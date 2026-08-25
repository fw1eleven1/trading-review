import "server-only";

import { randomBytes } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { positions } from "@/db/schema";
import { isShareToken, toSharePath, toSharedImageUrl } from "@/lib/share";
import { getStorage } from "@/lib/storage";
import type { PositionDto, ShareDto } from "@/server/dto";
import { notFound } from "@/server/http";
import { toPositionDto, type PositionWithTags } from "@/server/serialize";

/**
 * 거래 기록의 공개 공유 링크.
 *
 * 토큰만 알면 로그인 없이 읽을 수 있으므로, 추측이 불가능한 128비트 난수를 쓰고
 * 소유자가 언제든 회수(revoke)할 수 있게 한다. 토큰을 지우면 링크는 즉시 죽는다.
 */

const WITH_TAGS = { tags: { with: { tag: true } } } as const;

function newToken(): string {
  return randomBytes(16).toString("hex");
}

function sortTags(position: PositionWithTags): PositionWithTags {
  return { ...position, tags: [...position.tags].sort((a, b) => a.tag.name.localeCompare(b.tag.name, "ko")) };
}

/**
 * 공유 링크를 켜거나 옵션만 바꾼다.
 * 이미 공유 중이면 토큰을 그대로 둔다 — 옵션을 바꿨다고 남에게 보낸 링크가 깨지면 곤란하다.
 */
export async function upsertShareLink(
  userId: string,
  positionId: string,
  hideAmount: boolean,
): Promise<ShareDto> {
  const existing = await db.query.positions.findFirst({
    columns: { shareToken: true },
    where: and(eq(positions.id, positionId), eq(positions.userId, userId)),
  });
  if (!existing) throw notFound("포지션을 찾을 수 없습니다.");

  const token = existing.shareToken ?? newToken();

  await db
    .update(positions)
    .set({
      shareToken: token,
      shareHideAmount: hideAmount,
      // 새로 켤 때만 시각을 남긴다. 옵션 변경은 "공유를 시작한 시점"이 아니다.
      ...(existing.shareToken ? {} : { sharedAt: new Date() }),
    })
    .where(and(eq(positions.id, positionId), eq(positions.userId, userId)));

  return { token, path: toSharePath(token), hideAmount };
}

/** 공유 중지 — 토큰을 지워 기존 링크를 무효화한다. */
export async function revokeShareLink(userId: string, positionId: string): Promise<void> {
  const [updated] = await db
    .update(positions)
    .set({ shareToken: null, sharedAt: null })
    .where(and(eq(positions.id, positionId), eq(positions.userId, userId)))
    .returning({ id: positions.id });

  if (!updated) throw notFound("포지션을 찾을 수 없습니다.");
}

export interface SharedPosition {
  /** 이미지 URL 이 공개 프록시 경로로 바뀌어 있고, 공유 토큰은 담기지 않은 DTO */
  position: PositionDto;
  hideAmount: boolean;
}

/**
 * 토큰으로 공유된 기록을 읽는다. 소유자 검증이 없는 유일한 조회 경로이므로
 * 토큰 형식을 먼저 거르고, 나가는 DTO 에서는 공유 메타데이터를 떼어 낸다.
 */
export async function getSharedPosition(token: string): Promise<SharedPosition> {
  if (!isShareToken(token)) throw notFound("공유된 거래 기록을 찾을 수 없습니다.");

  const row = await db.query.positions.findFirst({
    where: eq(positions.shareToken, token),
    with: WITH_TAGS,
  });
  if (!row) throw notFound("공유된 거래 기록을 찾을 수 없습니다.");

  const dto = toPositionDto(sortTags(row));

  return {
    hideAmount: row.shareHideAmount,
    position: {
      ...dto,
      entryImageUrl: toSharedImageUrl(dto.entryImageUrl, token),
      exitImageUrl: toSharedImageUrl(dto.exitImageUrl, token),
      // 열람자에게 공유 설정까지 내려줄 이유가 없다.
      share: null,
    },
  };
}

/**
 * 이 토큰으로 공개해도 되는 이미지 키인지 확인한다.
 * 토큰이 붙었다고 스토리지 전체가 열리면 안 되므로, 해당 기록이 실제로 참조하는 키만 통과시킨다.
 */
export async function isSharedImageKey(token: string, key: string): Promise<boolean> {
  if (!isShareToken(token)) return false;

  const row = await db.query.positions.findFirst({
    columns: { entryImageUrl: true, exitImageUrl: true },
    where: eq(positions.shareToken, token),
  });
  if (!row) return false;

  const storage = getStorage();
  const allowed = new Set(
    [row.entryImageUrl, row.exitImageUrl]
      .filter((url): url is string => Boolean(url))
      .map((url) => storage.keyFromUrl(url))
      .filter((k): k is string => Boolean(k))
      // 드라이버가 URL 용으로 인코딩해 둔 키를 라우트 파라미터(디코드된 값)와 같은 형태로 맞춘다.
      .map((k) => k.split("/").map(decodeURIComponent).join("/")),
  );

  return allowed.has(key);
}
