import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { tags, users } from "@/db/schema";
import { DEFAULT_TAGS } from "@/server/default-tags";
import { hashPassword, verifyPassword } from "@/server/password";

/** 가입/로그인 판정 로직. 쿠키·리다이렉트 같은 표현 계층은 Server Action 이 담당한다. */

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export type SignupResult = { ok: true; userId: string } | { ok: false; reason: "duplicate" };

export async function registerUser(email: string, password: string): Promise<SignupResult> {
  const passwordHash = await hashPassword(password);

  const [user] = await db
    .insert(users)
    .values({ email: normalizeEmail(email), passwordHash })
    // 이메일 unique 제약에 걸리면 빈 배열이 돌아온다 = 이미 가입된 이메일.
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });

  if (!user) return { ok: false, reason: "duplicate" };

  // 첫 화면이 비어 있지 않도록 기본 태그를 깔아준다.
  await db
    .insert(tags)
    .values(DEFAULT_TAGS.map((name) => ({ userId: user.id, name })))
    .onConflictDoNothing();

  return { ok: true, userId: user.id };
}

/** 자격 증명이 맞으면 userId, 아니면 null. 이메일 존재 여부는 호출 측에 구분해서 알리지 않는다. */
export async function authenticate(email: string, password: string): Promise<string | null> {
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);

  // 미가입 이메일도 해싱 비용을 동일하게 치러 응답 시간으로 가입 여부가 새지 않게 한다.
  if (!user) {
    await hashPassword(password);
    return null;
  }

  return (await verifyPassword(password, user.passwordHash)) ? user.id : null;
}
