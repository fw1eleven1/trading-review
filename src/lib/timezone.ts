import { addMonths } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/**
 * 캘린더 집계는 사용자의 로컬 타임존 기준 "날짜"로 묶여야 한다.
 * DB 는 timestamptz 로 저장하므로, 경계 계산과 날짜 키 추출을 이 모듈로 일원화한다.
 */
export const APP_TIME_ZONE = process.env.NEXT_PUBLIC_APP_TIME_ZONE ?? "Asia/Seoul";

/** 해당 월(로컬 기준)의 [시작, 다음 달 시작) UTC 인스턴트 */
export function monthRange(year: number, month: number): { start: Date; end: Date } {
  const start = fromZonedTime(`${year}-${String(month).padStart(2, "0")}-01T00:00:00`, APP_TIME_ZONE);
  const end = fromZonedTime(
    formatInTimeZone(addMonths(start, 1), APP_TIME_ZONE, "yyyy-MM-01'T'00:00:00"),
    APP_TIME_ZONE,
  );
  return { start, end };
}

/** UTC 인스턴트 → 로컬 기준 yyyy-MM-dd 키 */
export function toLocalDateKey(date: Date): string {
  return formatInTimeZone(date, APP_TIME_ZONE, "yyyy-MM-dd");
}

/** UTC 인스턴트 → 로컬 기준 표시 문자열 */
export function formatLocal(date: Date, pattern = "yyyy-MM-dd HH:mm"): string {
  return formatInTimeZone(date, APP_TIME_ZONE, pattern);
}

/** <input type="datetime-local"> 값으로 쓸 로컬 문자열 */
export function toLocalInputValue(date: Date): string {
  return formatInTimeZone(date, APP_TIME_ZONE, "yyyy-MM-dd'T'HH:mm");
}

/** <input type="datetime-local"> 값 → UTC Date */
export function fromLocalInputValue(value: string): Date {
  return fromZonedTime(value, APP_TIME_ZONE);
}
