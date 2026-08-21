import { AMOUNT_SCALE, Decimal, RATE_SCALE, quantize, toDecimal, type DecimalInput } from "@/lib/decimal";

export type Side = "LONG" | "SHORT";
export type Result = "WIN" | "LOSS" | "DRAW";

export interface PnlRateInput {
  side: Side;
  entryPrice: DecimalInput;
  exitPrice: DecimalInput;
  leverage: DecimalInput;
}

/**
 * TRD 3.1 수익률 산출 공식 (수수료/펀딩비 제외 단순 계산)
 *
 *   LONG  : Rate = (Exit - Entry) / Entry x Lev x 100
 *   SHORT : Rate = (Entry - Exit) / Entry x Lev x 100
 *
 * 수량을 기록하지 않으므로 손익금은 계산하지 않고 사용자가 입력한 값을 그대로 쓴다.
 *
 * @returns 최종 수익률(%) — DECIMAL(10, 4) 스케일 문자열
 */
export function calculatePnlRate(input: PnlRateInput): string {
  const entry = toDecimal(input.entryPrice);
  const exit = toDecimal(input.exitPrice);
  const leverage = toDecimal(input.leverage);

  if (entry.lte(0)) {
    throw new Error("진입 가격은 0보다 커야 합니다.");
  }

  const diff = input.side === "LONG" ? exit.minus(entry) : entry.minus(exit);

  return quantize(diff.div(entry).times(leverage).times(100), RATE_SCALE);
}

/** TRD 3.2 승/패 판정 — 입력된 손익금의 부호를 기준으로 한다. */
export function judgeResult(pnlAmount: DecimalInput): Result {
  const value = toDecimal(pnlAmount);
  if (value.gt(0)) return "WIN";
  if (value.lt(0)) return "LOSS";
  return "DRAW";
}

export interface WinRateInput {
  wins: number;
  losses: number;
  draws: number;
}

/**
 * TRD 3.2 월별 종합 승률
 *   Win Rate(%) = Total Wins / Total Closed Trades x 100
 *   (Total Closed Trades = Wins + Losses + Draws)
 */
export function calculateWinRate({ wins, losses, draws }: WinRateInput): number {
  const total = wins + losses + draws;
  if (total === 0) return 0;
  return new Decimal(wins).div(total).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/** 손익금 배열의 총합 — 월별 누적 손익 */
export function sumPnl(amounts: DecimalInput[]): string {
  const total = amounts.reduce<Decimal>((acc, cur) => acc.plus(toDecimal(cur)), new Decimal(0));
  return quantize(total, AMOUNT_SCALE);
}

/**
 * 수익률 배열의 단순 합 — 손익금을 감춘 모드에서 쓰는 누적 지표.
 * 계좌 규모를 기록하지 않으므로 자본 가중 수익률은 계산할 수 없고,
 * 거래별 수익률을 그대로 더한 "누적 수익률"로 추이만 본다.
 */
export function sumRate(rates: DecimalInput[]): string {
  const total = rates.reduce<Decimal>((acc, cur) => acc.plus(toDecimal(cur)), new Decimal(0));
  return quantize(total, RATE_SCALE);
}
