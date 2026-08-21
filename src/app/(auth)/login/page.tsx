import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/server/current-user";

export const dynamic = "force-dynamic";

export const metadata = { title: "로그인 — Trading Review" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // 이미 로그인한 사용자가 뒤로가기로 들어오는 경우를 정리한다.
  if (await getSessionUser()) redirect("/");

  const { next } = await searchParams;
  return <AuthForm mode="login" next={typeof next === "string" ? next : undefined} />;
}
