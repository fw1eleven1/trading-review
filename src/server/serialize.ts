import type { PositionRow } from "@/db/schema";
import { AMOUNT_SCALE, LEVERAGE_SCALE, RATE_SCALE, quantize } from "@/lib/decimal";
import { toSharePath } from "@/lib/share";
import type { PositionDto } from "@/server/dto";

/**
 * node-postgres 는 numeric 을 문자열로 돌려준다.
 * 컬럼 스케일이 유실되는 경우가 없도록 DTO 단계에서 한 번 더 고정한다.
 */
function dec(value: string | null | undefined, scale: number): string | null {
  return value == null ? null : quantize(value, scale);
}

export type PositionWithTags = PositionRow & {
  tags: { tag: { id: string; name: string } }[];
};

export function toPositionDto(position: PositionWithTags): PositionDto {
  return {
    id: position.id,
    ticker: position.ticker,
    side: position.side,
    status: position.status,
    leverage: dec(position.leverage, LEVERAGE_SCALE)!,

    entryPrice: dec(position.entryPrice, AMOUNT_SCALE)!,
    entryAt: position.entryAt.toISOString(),
    entryImageUrl: position.entryImageUrl,

    exitPrice: dec(position.exitPrice, AMOUNT_SCALE),
    exitAt: position.exitAt?.toISOString() ?? null,
    exitImageUrl: position.exitImageUrl,

    pnlAmount: dec(position.pnlAmount, AMOUNT_SCALE),
    pnlRate: dec(position.pnlRate, RATE_SCALE),
    result: position.result,

    entryMemo: position.entryMemo,
    exitMemo: position.exitMemo,
    tags: position.tags.map(({ tag }) => ({ id: tag.id, name: tag.name })),
    share: position.shareToken
      ? {
          token: position.shareToken,
          path: toSharePath(position.shareToken),
          hideAmount: position.shareHideAmount,
        }
      : null,
    createdAt: position.createdAt.toISOString(),
    updatedAt: position.updatedAt.toISOString(),
  };
}
