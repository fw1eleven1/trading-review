import "server-only";

import { and, asc, eq, gte, lt } from "drizzle-orm";

import { db } from "@/db";
import { positions } from "@/db/schema";
import { calculateWinRate, sumPnl, sumRate } from "@/lib/pnl";
import { monthRange, toLocalDateKey } from "@/lib/timezone";
import type { CalendarDayDto, CalendarResponseDto } from "@/server/dto";

/**
 * 월별 캘린더 집계.
 * TRD 6. 성능 최적화 — 개별 거래 전체 데이터를 로드하지 않고
 * 승/패 판정과 손익금, Open 포지션 수량만 선택 조회한다.
 */
export async function getCalendar(
  userId: string,
  year: number,
  month: number,
): Promise<CalendarResponseDto> {
  const { start, end } = monthRange(year, month);

  const [closed, open] = await Promise.all([
    // 해당 월에 "종료된" 포지션 — 승패 요약 및 손익 집계 기준
    db
      .select({
        exitAt: positions.exitAt,
        result: positions.result,
        pnlAmount: positions.pnlAmount,
        pnlRate: positions.pnlRate,
      })
      .from(positions)
      .where(
        and(
          eq(positions.userId, userId),
          eq(positions.status, "CLOSED"),
          gte(positions.exitAt, start),
          lt(positions.exitAt, end),
        ),
      )
      .orderBy(asc(positions.exitAt)),

    // 진행중인 포지션 — 진입일 기준으로 뱃지 표시
    db
      .select({ entryAt: positions.entryAt })
      .from(positions)
      .where(
        and(
          eq(positions.userId, userId),
          eq(positions.status, "OPEN"),
          gte(positions.entryAt, start),
          lt(positions.entryAt, end),
        ),
      ),
  ]);

  const days = new Map<string, CalendarDayDto>();
  const ensureDay = (date: string): CalendarDayDto => {
    let day = days.get(date);
    if (!day) {
      day = { date, results: [], pnlAmount: "0", pnlRate: "0", openPositionsCount: 0 };
      days.set(date, day);
    }
    return day;
  };

  const dailyPnl = new Map<string, string[]>();
  const dailyRate = new Map<string, string[]>();

  for (const row of closed) {
    if (!row.exitAt || !row.result) continue;
    const key = toLocalDateKey(row.exitAt);
    ensureDay(key).results.push(row.result);
    const amounts = dailyPnl.get(key) ?? [];
    amounts.push(row.pnlAmount ?? "0");
    dailyPnl.set(key, amounts);
    const rates = dailyRate.get(key) ?? [];
    rates.push(row.pnlRate ?? "0");
    dailyRate.set(key, rates);
  }

  for (const [key, amounts] of dailyPnl) {
    ensureDay(key).pnlAmount = sumPnl(amounts);
  }

  for (const [key, rates] of dailyRate) {
    ensureDay(key).pnlRate = sumRate(rates);
  }

  for (const row of open) {
    ensureDay(toLocalDateKey(row.entryAt)).openPositionsCount += 1;
  }

  const winCount = closed.filter((r) => r.result === "WIN").length;
  const lossCount = closed.filter((r) => r.result === "LOSS").length;
  const drawCount = closed.filter((r) => r.result === "DRAW").length;

  return {
    summary: {
      year,
      month,
      totalPnlAmount: sumPnl(closed.map((r) => r.pnlAmount ?? "0")),
      totalPnlRate: sumRate(closed.map((r) => r.pnlRate ?? "0")),
      totalTrades: closed.length,
      winCount,
      lossCount,
      drawCount,
      openCount: open.length,
      winRate: calculateWinRate({ wins: winCount, losses: lossCount, draws: drawCount }),
    },
    calendarDays: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}
