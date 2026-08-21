import type { PositionSide, PositionStatus, TradeResult } from "@/db/schema";

export interface TagDto {
  id: string;
  name: string;
}

export interface TickerDto {
  id: string;
  symbol: string;
  /** 이 티커로 기록한 거래 수 */
  usageCount: number;
}

export interface PositionDto {
  id: string;
  ticker: string;
  side: PositionSide;
  status: PositionStatus;
  leverage: string;

  entryPrice: string;
  entryAt: string;
  entryImageUrl: string | null;

  exitPrice: string | null;
  exitAt: string | null;
  exitImageUrl: string | null;

  pnlAmount: string | null;
  pnlRate: string | null;
  result: TradeResult | null;

  entryMemo: string | null;
  exitMemo: string | null;
  tags: TagDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CalendarDayDto {
  date: string;
  results: TradeResult[];
  pnlAmount: string;
  /** 그날 종료된 거래들의 수익률 단순 합 */
  pnlRate: string;
  openPositionsCount: number;
}

export interface CalendarSummaryDto {
  year: number;
  month: number;
  totalPnlAmount: string;
  /** 그달 종료된 거래들의 수익률 단순 합 */
  totalPnlRate: string;
  totalTrades: number;
  winCount: number;
  lossCount: number;
  drawCount: number;
  openCount: number;
  winRate: number;
}

export interface CalendarResponseDto {
  summary: CalendarSummaryDto;
  calendarDays: CalendarDayDto[];
}

export interface PaginatedDto<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
