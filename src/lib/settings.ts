/**
 * 사용자 표시 설정.
 * 서버 렌더링 시점에 이미 알고 있어야 화면 깜빡임이 없으므로 쿠키에 저장한다.
 * (로그인 개념이 없는 단일 사용자 앱이라 DB 대신 쿠키로 충분하다)
 */

/** 손익 표시 방식 — amount: 손익금 중심, rate: 수익률만 노출 */
export type PnlDisplay = "amount" | "rate";

export interface AppSettings {
  pnlDisplay: PnlDisplay;
}

export const PNL_DISPLAY_COOKIE = "tr_pnl_display";
/** 1년 — 설정은 브라우저에 오래 남아 있어야 한다 */
export const SETTINGS_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const DEFAULT_SETTINGS: AppSettings = { pnlDisplay: "amount" };

export function parsePnlDisplay(value: string | null | undefined): PnlDisplay {
  return value === "rate" ? "rate" : "amount";
}

/** 손익 금액을 감춰야 하는 모드인지 */
export function hidesAmount(settings: AppSettings): boolean {
  return settings.pnlDisplay === "rate";
}
