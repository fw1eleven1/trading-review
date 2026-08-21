import { Decimal } from "@/lib/decimal";
import type { PnlDisplay } from "@/lib/settings";

/** 손익금 — 달러 기호와 부호를 붙이고 소수점 2자리로 표시 */
export function formatMoney(value: string | number | null | undefined, opts: { sign?: boolean } = {}): string {
  if (value == null) return "—";
  const d = new Decimal(value);
  const sign = d.lt(0) ? "-" : opts.sign && d.gt(0) ? "+" : "";
  const amount = d.abs().toNumber().toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}$${amount}`;
}

/** 수익률(%) — 부호 포함, 소수점 2자리 */
export function formatRate(value: string | number | null | undefined): string {
  if (value == null) return "—";
  const d = new Decimal(value);
  const sign = d.gt(0) ? "+" : "";
  return `${sign}${d.toDecimalPlaces(2).toString()}%`;
}

/**
 * 표시 설정에 맞춘 손익 문자열.
 * rate 모드에서는 금액을 아예 만들지 않고 수익률만 돌려준다.
 */
export function formatPnl(
  display: PnlDisplay,
  value: { amount: string | number | null | undefined; rate: string | number | null | undefined },
): string {
  return display === "rate" ? formatRate(value.rate) : formatMoney(value.amount, { sign: true });
}

/** 가격/수량 — 의미 없는 뒤쪽 0 을 제거해 자릿수를 압축 */
export function formatQuantity(value: string | number | null | undefined): string {
  if (value == null) return "—";
  const d = new Decimal(value);
  const fixed = d.toFixed(8).replace(/\.?0+$/, "");
  const [int, frac] = fixed.split(".");
  const grouped = Number(int).toLocaleString("ko-KR");
  return frac ? `${grouped}.${frac}` : grouped;
}

/** 레버리지 — 1.00 → 1x, 2.50 → 2.5x */
export function formatLeverage(value: string | number | null | undefined): string {
  if (value == null) return "—";
  return `${new Decimal(value).toDecimalPlaces(2).toString()}x`;
}

export function pnlTone(value: string | number | null | undefined): "win" | "loss" | "flat" {
  if (value == null) return "flat";
  const d = new Decimal(value);
  if (d.gt(0)) return "win";
  if (d.lt(0)) return "loss";
  return "flat";
}

export const RESULT_LABEL = { WIN: "승", LOSS: "패", DRAW: "무" } as const;
export const SIDE_LABEL = { LONG: "롱", SHORT: "숏" } as const;
