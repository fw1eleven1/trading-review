"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { loginSchema, signupSchema } from "@/lib/validation";
import { authenticate, registerUser } from "@/server/auth";
import { createSession, deleteSession } from "@/server/session";

export type AuthFormState = {
  /** 필드별 검증 오류 */
  errors?: Partial<Record<"email" | "password" | "passwordConfirm", string[]>>;
  /** 폼 전체에 대한 오류 (자격 증명 불일치 등) */
  message?: string;
  /** 재렌더 시 입력값을 잃지 않도록 되돌려준다. 비밀번호는 담지 않는다. */
  email?: string;
};

/**
 * 로그인 후 돌아갈 경로. 외부 도메인으로 튕기지 않도록 앱 내부 절대경로만 허용한다.
 * `//evil.com` 은 브라우저가 프로토콜 상대 URL 로 해석하므로 함께 막는다.
 */
function safeRedirectTo(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

export async function signup(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signupSchema.safeParse({
    email,
    password: formData.get("password"),
    passwordConfirm: formData.get("passwordConfirm"),
  });

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, email };
  }

  const result = await registerUser(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return { errors: { email: ["이미 가입된 이메일입니다."] }, email };
  }

  await createSession(result.userId);
  // redirect 는 내부적으로 예외를 던지므로 try/catch 바깥에서 호출해야 한다.
  redirect(safeRedirectTo(formData.get("next")));
}

export async function login(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, email };
  }

  const userId = await authenticate(parsed.data.email, parsed.data.password);
  if (!userId) {
    // 어느 쪽이 틀렸는지 알리지 않아 가입 여부가 새지 않게 한다.
    return { message: "이메일 또는 비밀번호가 올바르지 않습니다.", email };
  }

  await createSession(userId);
  redirect(safeRedirectTo(formData.get("next")));
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
