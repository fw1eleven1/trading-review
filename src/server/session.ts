import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  createSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/server/session-token";

/**
 * 세션 쿠키 읽기/쓰기.
 * 쓰기(set/delete)는 Server Function 과 Route Handler 에서만 가능하다 (렌더링 중에는 불가).
 */

export async function createSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    // 로컬 개발은 http 라서 secure 를 켜면 쿠키가 저장되지 않는다.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function deleteSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** 렌더 패스 안에서 반복 호출돼도 쿠키 파싱/서명 검증은 한 번만 한다. */
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
});
