import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { AgentationToolbar } from "@/components/dev/agentation-toolbar";
import { UserMenu } from "@/components/user-menu";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Trading Review — 매매 일지",
  description: "주식·암호화폐 매매 기록과 월별 손익·승률 추적",
};

export const viewport: Viewport = {
  themeColor: "#0a0d13",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        {/* 한글 본문용 Pretendard. 동적 서브셋이라 실제 쓰인 글자 범위만 내려받는다. */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex min-h-full flex-col">
        <div className="app-backdrop" aria-hidden="true" />
        {/* 세션 조회는 UserMenu 안에서만 일어나므로 나머지 화면은 먼저 스트리밍된다. */}
        <AppNav
          userSlot={
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          }
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 sm:px-6">
          <p className="border-t border-border/60 pt-4 text-xs text-muted/60">
            Trading Review · 기록이 쌓일수록 판단이 정확해집니다
          </p>
        </footer>
        <AgentationToolbar />
      </body>
    </html>
  );
}
