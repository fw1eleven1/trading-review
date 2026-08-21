import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/server/current-user";

export const dynamic = "force-dynamic";

export const metadata = { title: "회원가입 — Trading Review" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  if (await getSessionUser()) redirect("/");

  const { next } = await searchParams;
  return <AuthForm mode="signup" next={typeof next === "string" ? next : undefined} />;
}
