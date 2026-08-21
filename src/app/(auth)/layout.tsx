import type { ReactNode } from "react";

/** 로그인·회원가입 공통 골격. 네비게이션이 없는 화면이라 폼만 화면 가운데에 세운다. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-sm py-8 sm:py-16">{children}</div>;
}
