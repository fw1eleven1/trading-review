import "server-only";

import { and, count, desc, eq, gte, ilike, inArray, lt, type SQL } from "drizzle-orm";

import { db } from "@/db";
import { positionTags, positions, tags, type PositionSide } from "@/db/schema";
import { AMOUNT_SCALE, LEVERAGE_SCALE, quantize } from "@/lib/decimal";
import { calculatePnlRate, judgeResult } from "@/lib/pnl";
import type {
  ClosePositionInput,
  CreatePositionInput,
  ListPositionsInput,
  UpdatePositionInput,
} from "@/lib/validation";
import type { PaginatedDto, PositionDto } from "@/server/dto";
import { badRequest, notFound } from "@/server/http";
import { deleteUnreferencedImages } from "@/server/image-cleanup";
import { toPositionDto, type PositionWithTags } from "@/server/serialize";

/** 관계형 조회 시 함께 끌어올 태그 서브트리 */
const WITH_TAGS = { tags: { with: { tag: true } } } as const;

/** 태그는 이름순으로 정렬해 내려준다 (중첩 관계는 SQL 정렬이 어려워 메모리에서 처리). */
function sortTags(position: PositionWithTags): PositionWithTags {
  return { ...position, tags: [...position.tags].sort((a, b) => a.tag.name.localeCompare(b.tag.name, "ko")) };
}

/** 태그가 해당 사용자 소유인지 검증 — 멀티테넌시 경계 방어 */
async function assertOwnedTags(userId: string, tagIds: string[]) {
  if (tagIds.length === 0) return;
  const unique = [...new Set(tagIds)];
  const [{ value }] = await db
    .select({ value: count() })
    .from(tags)
    .where(and(inArray(tags.id, unique), eq(tags.userId, userId)));

  if (value !== unique.length) {
    throw badRequest("존재하지 않거나 접근할 수 없는 태그가 포함되어 있습니다.");
  }
}

/** 소유권을 확인하며 단건 조회 */
async function findOwned(userId: string, positionId: string) {
  const row = await db.query.positions.findFirst({
    where: and(eq(positions.id, positionId), eq(positions.userId, userId)),
  });
  return row ?? null;
}

/** 태그까지 붙여 다시 읽어 DTO 로 변환 */
async function loadDto(positionId: string): Promise<PositionDto> {
  const row = await db.query.positions.findFirst({
    where: eq(positions.id, positionId),
    with: WITH_TAGS,
  });
  if (!row) throw notFound("포지션을 찾을 수 없습니다.");
  return toPositionDto(sortTags(row));
}

/**
 * 종료 정보로부터 손익/판정 필드를 산출한다.
 * 손익금은 수량이 없어 계산할 수 없으므로 입력값을 스케일만 맞춰 저장하고, 승패도 그 부호로 판정한다.
 */
function deriveClosedFields(args: {
  side: PositionSide;
  entryPrice: string;
  leverage: string;
  exitPrice: string;
  pnlAmount: string;
}) {
  const pnlAmount = quantize(args.pnlAmount, AMOUNT_SCALE);
  return {
    pnlAmount,
    pnlRate: calculatePnlRate({
      side: args.side,
      entryPrice: args.entryPrice,
      exitPrice: args.exitPrice,
      leverage: args.leverage,
    }),
    result: judgeResult(pnlAmount),
  };
}

export async function createPosition(userId: string, input: CreatePositionInput): Promise<PositionDto> {
  await assertOwnedTags(userId, input.tagIds);

  const leverage = quantize(input.leverage, LEVERAGE_SCALE);
  const entryPrice = quantize(input.entryPrice, AMOUNT_SCALE);

  const isClosed = Boolean(input.exitPrice && input.exitAt);
  const closed = isClosed
    ? deriveClosedFields({
        side: input.side,
        entryPrice,
        leverage,
        exitPrice: input.exitPrice!,
        // 스키마가 종료 정보와 함께 들어오도록 보장한다.
        pnlAmount: input.pnlAmount!,
      })
    : null;

  const uniqueTagIds = [...new Set(input.tagIds)];

  const positionId = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(positions)
      .values({
        userId,
        ticker: input.ticker,
        side: input.side,
        leverage,
        status: isClosed ? "CLOSED" : "OPEN",
        entryPrice,
        entryAt: new Date(input.entryAt),
        entryImageUrl: input.entryImageUrl ?? null,
        exitPrice: isClosed ? quantize(input.exitPrice!, AMOUNT_SCALE) : null,
        exitAt: isClosed ? new Date(input.exitAt!) : null,
        exitImageUrl: isClosed ? (input.exitImageUrl ?? null) : null,
        pnlAmount: closed?.pnlAmount ?? null,
        pnlRate: closed?.pnlRate ?? null,
        result: closed?.result ?? null,
        entryMemo: input.entryMemo ?? null,
        exitMemo: isClosed ? (input.exitMemo ?? null) : null,
      })
      .returning({ id: positions.id });

    if (uniqueTagIds.length > 0) {
      await tx.insert(positionTags).values(uniqueTagIds.map((tagId) => ({ positionId: created.id, tagId })));
    }
    return created.id;
  });

  return loadDto(positionId);
}

export async function closePosition(
  userId: string,
  positionId: string,
  input: ClosePositionInput,
): Promise<PositionDto> {
  const existing = await findOwned(userId, positionId);
  if (!existing) throw notFound("포지션을 찾을 수 없습니다.");
  if (existing.status === "CLOSED") throw badRequest("이미 종료된 포지션입니다.");

  const exitAt = new Date(input.exitAt);
  if (exitAt < existing.entryAt) throw badRequest("종료 일시는 진입 일시보다 빠를 수 없습니다.");

  const closed = deriveClosedFields({
    side: existing.side,
    entryPrice: existing.entryPrice,
    leverage: existing.leverage,
    exitPrice: input.exitPrice,
    pnlAmount: input.pnlAmount,
  });

  await db
    .update(positions)
    .set({
      status: "CLOSED",
      exitPrice: quantize(input.exitPrice, AMOUNT_SCALE),
      exitAt,
      exitImageUrl: input.exitImageUrl ?? null,
      exitMemo: input.exitMemo ?? null,
      ...closed,
    })
    .where(eq(positions.id, positionId));

  return loadDto(positionId);
}

export async function updatePosition(
  userId: string,
  positionId: string,
  input: UpdatePositionInput,
): Promise<PositionDto> {
  const existing = await findOwned(userId, positionId);
  if (!existing) throw notFound("포지션을 찾을 수 없습니다.");
  if (input.tagIds) await assertOwnedTags(userId, input.tagIds);

  const side = input.side ?? existing.side;
  const leverage = input.leverage ? quantize(input.leverage, LEVERAGE_SCALE) : existing.leverage;
  const entryPrice = input.entryPrice ? quantize(input.entryPrice, AMOUNT_SCALE) : existing.entryPrice;
  const entryAt = input.entryAt ? new Date(input.entryAt) : existing.entryAt;

  // exitPrice/exitAt 은 null 을 명시하면 종료 해제(OPEN 복귀)로 해석한다.
  const exitPrice =
    input.exitPrice === undefined
      ? existing.exitPrice
      : input.exitPrice === null
        ? null
        : quantize(input.exitPrice, AMOUNT_SCALE);
  const exitAt =
    input.exitAt === undefined ? existing.exitAt : input.exitAt === null ? null : new Date(input.exitAt);

  if ((exitPrice === null) !== (exitAt === null)) {
    throw badRequest("종료 가격과 종료 일시는 함께 입력하거나 함께 비워야 합니다.");
  }
  if (exitAt && exitAt < entryAt) {
    throw badRequest("종료 일시는 진입 일시보다 빠를 수 없습니다.");
  }

  const isClosed = exitPrice !== null && exitAt !== null;
  // 종료 상태를 유지하는 수정에서 손익금을 새로 보내지 않으면 기존 값을 이어 쓴다.
  const pnlAmount = input.pnlAmount === undefined ? existing.pnlAmount : input.pnlAmount;
  if (isClosed && pnlAmount === null) {
    throw badRequest("종료된 거래에는 실현 손익금이 필요합니다.");
  }
  const closed = isClosed
    ? deriveClosedFields({ side, entryPrice, leverage, exitPrice, pnlAmount: pnlAmount! })
    : null;

  // 교체되거나 떨어져 나간 이미지를 나중에 정리하려면 최종 값을 먼저 확정해야 한다.
  // 종료를 해제하면 종료 이미지도 함께 떨어져 나간다.
  const entryImageUrl = input.entryImageUrl === undefined ? existing.entryImageUrl : input.entryImageUrl;
  const exitImageUrl = isClosed
    ? input.exitImageUrl === undefined
      ? existing.exitImageUrl
      : input.exitImageUrl
    : null;

  await db.transaction(async (tx) => {
    await tx
      .update(positions)
      .set({
        ticker: input.ticker ?? existing.ticker,
        side,
        leverage,
        entryPrice,
        entryAt,
        entryImageUrl,
        status: isClosed ? "CLOSED" : "OPEN",
        exitPrice,
        exitAt,
        exitImageUrl,
        pnlAmount: closed?.pnlAmount ?? null,
        pnlRate: closed?.pnlRate ?? null,
        result: closed?.result ?? null,
        entryMemo: input.entryMemo === undefined ? existing.entryMemo : input.entryMemo,
        exitMemo: isClosed
          ? input.exitMemo === undefined
            ? existing.exitMemo
            : input.exitMemo
          : null,
      })
      .where(eq(positions.id, positionId));

    if (input.tagIds) {
      await tx.delete(positionTags).where(eq(positionTags.positionId, positionId));
      const uniqueTagIds = [...new Set(input.tagIds)];
      if (uniqueTagIds.length > 0) {
        await tx.insert(positionTags).values(uniqueTagIds.map((tagId) => ({ positionId, tagId })));
      }
    }
  });

  // 트랜잭션이 끝난 뒤에 부른다 — 행이 새 URL 로 갱신돼야 옛 이미지가 미참조로 잡힌다.
  await deleteUnreferencedImages([
    entryImageUrl === existing.entryImageUrl ? null : existing.entryImageUrl,
    exitImageUrl === existing.exitImageUrl ? null : existing.exitImageUrl,
  ]);

  return loadDto(positionId);
}

export async function deletePosition(userId: string, positionId: string): Promise<void> {
  const [deleted] = await db
    .delete(positions)
    .where(and(eq(positions.id, positionId), eq(positions.userId, userId)))
    .returning({
      id: positions.id,
      entryImageUrl: positions.entryImageUrl,
      exitImageUrl: positions.exitImageUrl,
    });
  if (!deleted) throw notFound("포지션을 찾을 수 없습니다.");

  // 행을 지운 뒤에 부른다 — 그래야 방금 지운 기록이 참조로 잡히지 않는다.
  await deleteUnreferencedImages([deleted.entryImageUrl, deleted.exitImageUrl]);
}

export async function getPosition(userId: string, positionId: string): Promise<PositionDto> {
  const row = await db.query.positions.findFirst({
    where: and(eq(positions.id, positionId), eq(positions.userId, userId)),
    with: WITH_TAGS,
  });
  if (!row) throw notFound("포지션을 찾을 수 없습니다.");
  return toPositionDto(sortTags(row));
}

export async function listPositions(
  userId: string,
  query: ListPositionsInput,
): Promise<PaginatedDto<PositionDto>> {
  const filters: SQL[] = [eq(positions.userId, userId)];

  if (query.status) filters.push(eq(positions.status, query.status));
  if (query.result) filters.push(eq(positions.result, query.result));
  if (query.ticker) filters.push(ilike(positions.ticker, `%${query.ticker}%`));
  if (query.from) filters.push(gte(positions.entryAt, new Date(query.from)));
  if (query.to) filters.push(lt(positions.entryAt, new Date(query.to)));
  if (query.tagId) {
    filters.push(
      inArray(
        positions.id,
        db
          .select({ id: positionTags.positionId })
          .from(positionTags)
          .where(eq(positionTags.tagId, query.tagId)),
      ),
    );
  }

  const where = and(...filters);

  const [[total], rows] = await Promise.all([
    db.select({ value: count() }).from(positions).where(where),
    db.query.positions.findMany({
      where,
      with: WITH_TAGS,
      orderBy: [desc(positions.entryAt), desc(positions.createdAt)],
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
    }),
  ]);

  return {
    items: rows.map((row) => toPositionDto(sortTags(row))),
    page: query.page,
    limit: query.limit,
    total: total.value,
    totalPages: Math.max(1, Math.ceil(total.value / query.limit)),
  };
}
