"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { PNL_DISPLAY_COOKIE, SETTINGS_COOKIE_MAX_AGE, parsePnlDisplay, type PnlDisplay } from "@/lib/settings";

/**
 * 손익 표시 방식 저장.
 * 쿠키 쓰기는 Server Function 에서만 가능하다 (렌더링 중에는 불가).
 * 모든 화면이 이 설정을 읽으므로 레이아웃 단위로 캐시를 무효화한다.
 */
export async function savePnlDisplay(value: PnlDisplay) {
  const store = await cookies();
  store.set(PNL_DISPLAY_COOKIE, parsePnlDisplay(value), {
    path: "/",
    maxAge: SETTINGS_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}
