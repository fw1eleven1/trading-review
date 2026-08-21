import "server-only";

import { cookies } from "next/headers";

import { PNL_DISPLAY_COOKIE, parsePnlDisplay, type AppSettings } from "@/lib/settings";

/** 요청 쿠키에서 표시 설정을 읽는다. 값이 없거나 깨졌으면 기본값. */
export async function getSettings(): Promise<AppSettings> {
  const store = await cookies();
  return { pnlDisplay: parsePnlDisplay(store.get(PNL_DISPLAY_COOKIE)?.value) };
}
