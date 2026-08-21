import "server-only";

import { and, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { positions, tickers } from "@/db/schema";
import type { TickerDto } from "@/server/dto";
import { badRequest, notFound } from "@/server/http";

/** 미리 등록해 둔 티커 목록. usageCount 는 실제 기록에서 그 티커를 쓴 거래 수다. */
export async function listTickers(userId: string): Promise<TickerDto[]> {
  const rows = await db
    .select({
      id: tickers.id,
      symbol: tickers.symbol,
      usageCount: count(positions.id),
    })
    .from(tickers)
    // 티커는 문자열로만 이어져 있어 FK 가 아니다. 사용자까지 맞춰야 남의 거래가 세어지지 않는다.
    .leftJoin(positions, and(eq(positions.ticker, tickers.symbol), eq(positions.userId, tickers.userId)))
    .where(eq(tickers.userId, userId))
    .groupBy(tickers.id, tickers.symbol)
    .orderBy(tickers.symbol);

  return rows;
}

/**
 * 자동완성 후보 — 등록해 둔 티커와 실제 기록에 쓰인 티커의 합집합.
 * 등록 전에 기록한 티커도 계속 후보로 남기고, 등록만 해 둔 티커는 첫 거래 전부터 뜨게 한다.
 */
export async function listTickerSymbols(userId: string): Promise<string[]> {
  const [registered, used] = await Promise.all([
    db.select({ symbol: tickers.symbol }).from(tickers).where(eq(tickers.userId, userId)),
    db.selectDistinct({ symbol: positions.ticker }).from(positions).where(eq(positions.userId, userId)),
  ]);

  const symbols = new Set([...registered, ...used].map((row) => row.symbol));
  return [...symbols].sort((a, b) => a.localeCompare(b));
}

export async function createTicker(userId: string, symbol: string): Promise<TickerDto> {
  const [created] = await db
    .insert(tickers)
    .values({ userId, symbol })
    // (user_id, symbol) unique 에 걸리면 빈 배열 = 이미 등록된 티커.
    .onConflictDoNothing({ target: [tickers.userId, tickers.symbol] })
    .returning({ id: tickers.id, symbol: tickers.symbol });

  if (!created) throw badRequest("이미 등록된 티커입니다.");
  return { ...created, usageCount: 0 };
}

/** 등록 목록에서만 지운다. 그 티커로 기록한 거래는 그대로 남는다. */
export async function deleteTicker(userId: string, tickerId: string): Promise<void> {
  const deleted = await db
    .delete(tickers)
    .where(and(eq(tickers.id, tickerId), eq(tickers.userId, userId)))
    .returning({ id: tickers.id });
  if (deleted.length === 0) throw notFound("티커를 찾을 수 없습니다.");
}
