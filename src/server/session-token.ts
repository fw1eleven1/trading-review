import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * 세션 토큰 서명/검증.
 *
 * DB 세션 테이블 없이 HMAC 서명 쿠키만으로 로그인 상태를 유지한다 (stateless session).
 * `next/headers` 에 의존하지 않으므로 Proxy(구 Middleware)와 서버 코드 양쪽에서 쓸 수 있다.
 */

export const SESSION_COOKIE = "session";

/** 30일. 재방문 시 갱신되지 않는 절대 만료다. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type SessionPayload = {
  /** users.id */
  sub: string;
  /** 만료 시각 (epoch seconds) */
  exp: number;
};

function secretKey(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET 환경변수가 없거나 너무 짧습니다(32자 이상). `openssl rand -base64 32` 로 생성해 .env 에 넣으세요.",
    );
  }
  return secret;
}

function sign(body: string): string {
  return createHmac("sha256", secretKey()).update(body).digest("base64url");
}

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload: SessionPayload = { sub: userId, exp: Math.floor(now / 1000) + SESSION_MAX_AGE };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** 서명이 유효하고 만료 전이면 payload, 아니면 null. */
export function verifySessionToken(token: string | undefined, now = Date.now()): SessionPayload | null {
  if (!token) return null;

  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;

  const body = token.slice(0, dot);
  const signature = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(body));
  // 길이가 다르면 timingSafeEqual 이 던지므로 먼저 거른다.
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (typeof payload.sub !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp * 1000 <= now) return null;
    return payload;
  } catch {
    return null;
  }
}
