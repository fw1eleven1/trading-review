import "server-only";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/db";
import { users } from "@/db/schema";
import { ApiError } from "@/server/http";
import { getSession } from "@/server/session";

/**
 * 데이터 접근 계층(DAL)의 인증 관문.
 * 모든 쿼리는 user_id 로 격리되어 있으므로, 여기서 얻은 id 를 넘기는 한
 * 다른 사용자의 데이터에 닿을 수 없다 (TRD 6. 멀티테넌시 데이터 격리).
 */

/** 비밀번호 해시는 어떤 경로로도 밖으로 내보내지 않는다. */
export type SessionUser = {
  id: string;
  email: string;
  createdAt: Date;
};

/** 세션이 없거나 이미 삭제된 사용자면 null. 렌더 패스당 한 번만 조회한다. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const [user] = await db
    .select({ id: users.id, email: users.email, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  return user ?? null;
});

/** 페이지·서버 액션용. 로그인하지 않았다면 로그인 화면으로 보낸다. */
export async function getCurrentUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function getCurrentUserId(): Promise<string> {
  const user = await getCurrentUser();
  return user.id;
}

/** 라우트 핸들러용. 리다이렉트 대신 401 JSON 으로 응답한다. */
export async function getApiUserId(): Promise<string> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "로그인이 필요합니다.");
  return user.id;
}
