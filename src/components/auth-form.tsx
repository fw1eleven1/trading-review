"use client";

import Link from "next/link";
import { useActionState } from "react";

import { login, signup, type AuthFormState } from "@/app/(auth)/actions";
import { AlertIcon } from "@/components/icons";
import { Button, Field } from "@/components/ui";

const COPY = {
  login: {
    title: "로그인",
    description: "이메일과 비밀번호로 매매 일지에 들어갑니다.",
    submit: "로그인",
    pending: "확인 중…",
    switchText: "아직 계정이 없나요?",
    switchLabel: "회원가입",
    switchHref: "/signup",
  },
  signup: {
    title: "회원가입",
    description: "이메일만 있으면 됩니다. 기록은 계정별로 분리되어 저장됩니다.",
    submit: "가입하고 시작하기",
    pending: "가입 중…",
    switchText: "이미 계정이 있나요?",
    switchLabel: "로그인",
    switchHref: "/login",
  },
} as const;

const INITIAL_STATE: AuthFormState = {};

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const copy = COPY[mode];
  const [state, formAction, pending] = useActionState(
    mode === "login" ? login : signup,
    INITIAL_STATE,
  );

  return (
    <div className="card p-6 sm:p-8">
      <div className="mb-6">
        <p className="eyebrow mb-2">{mode === "login" ? "Sign in" : "Sign up"}</p>
        <h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{copy.description}</p>
      </div>

      <form action={formAction} className="space-y-4">
        {/* 보호된 화면에서 튕겨온 경우 로그인 후 그 자리로 되돌려 보낸다. */}
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <Field label="이메일" error={state?.errors?.email?.[0]} required>
          <input
            className="field"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={state?.email}
            required
          />
        </Field>

        <Field
          label="비밀번호"
          error={state?.errors?.password?.[0]}
          hint={mode === "signup" ? "8자 이상" : undefined}
          required
        >
          <input
            className="field"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </Field>

        {mode === "signup" ? (
          <Field label="비밀번호 확인" error={state?.errors?.passwordConfirm?.[0]} required>
            <input className="field" name="passwordConfirm" type="password" autoComplete="new-password" required />
          </Field>
        ) : null}

        {state?.message ? (
          <p className="flex items-center gap-2 rounded-lg border border-loss/35 bg-loss-soft/30 px-3 py-2 text-sm text-loss">
            <AlertIcon className="size-4 shrink-0" />
            {state.message}
          </p>
        ) : null}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? copy.pending : copy.submit}
        </Button>
      </form>

      <p className="mt-6 border-t border-border/60 pt-4 text-center text-sm text-muted">
        {copy.switchText}{" "}
        <Link href={copy.switchHref} className="text-accent underline-offset-4 hover:underline">
          {copy.switchLabel}
        </Link>
      </p>
    </div>
  );
}
