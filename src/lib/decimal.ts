import Decimal from "decimal.js";

/**
 * 가상자산 소수점 정밀도 유지를 위해 애플리케이션 레벨 연산은 모두 Decimal 로 처리한다.
 * (TRD 3. 핵심 비즈니스 및 계산 로직)
 */
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -30, toExpPos: 30 });

/** positions 테이블의 금액/수량 컬럼 스케일 — DECIMAL(20, 8) */
export const AMOUNT_SCALE = 8;
/** positions.pnl_rate 컬럼 스케일 — DECIMAL(10, 4) */
export const RATE_SCALE = 4;
/** positions.leverage 컬럼 스케일 — DECIMAL(5, 2) */
export const LEVERAGE_SCALE = 2;

export type DecimalInput = Decimal | string | number;

export function toDecimal(value: DecimalInput): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

/** DB 컬럼 스케일에 맞춰 반올림한 문자열. numeric 컬럼에 그대로 넣을 수 있다. */
export function quantize(value: DecimalInput, scale: number): string {
  return toDecimal(value).toFixed(scale, Decimal.ROUND_HALF_UP);
}

/** 화면 표시용 — 불필요한 뒤쪽 0 을 제거한다. */
export function trimZeros(value: string): string {
  if (!value.includes(".")) return value;
  return value.replace(/\.?0+$/, "");
}

export { Decimal };
