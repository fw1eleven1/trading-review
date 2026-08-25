"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { CalendarIcon, CandleMark, ListIcon, PlusIcon, SettingsIcon, TagIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/", label: "캘린더", Icon: CalendarIcon },
  { href: "/positions", label: "거래 목록", Icon: ListIcon },
  { href: "/tags", label: "티커·태그", Icon: TagIcon },
  { href: "/settings", label: "설정", Icon: SettingsIcon },
] as const;

/** 로그인·회원가입 화면은 네비게이션 없이 폼만 보여준다. */
const BARE_ROUTES = ["/login", "/signup"];

/** 공유 링크는 로그인하지 않은 사람도 열기 때문에 앱 메뉴를 보여주지 않는다. */
const BARE_PREFIXES = ["/share/"];

export function AppNav({ userSlot }: { userSlot?: ReactNode }) {
  const pathname = usePathname();

  if (BARE_ROUTES.includes(pathname) || BARE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
      {/* 윗줄: 로고와 계정 메뉴(계정 정보·로그아웃) */}
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 pt-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Trading Review 홈">
          <span className="grid size-8 place-items-center rounded-lg border border-accent/25 bg-accent-soft/70 text-accent transition-colors group-hover:border-accent/45">
            <CandleMark className="size-4.5" />
          </span>
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">Trading Review</span>
        </Link>

        <div className="ml-auto flex items-center">{userSlot}</div>
      </div>

      {/* 아랫줄: 메뉴와 거래 기록 버튼 */}
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 pb-3 pt-2 sm:px-6">
        <nav className="flex items-center gap-0.5">
          {LINKS.map(({ href, label, Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-200 sm:px-3",
                  active ? "text-foreground" : "text-muted hover:bg-surface-2/70 hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
                {active ? (
                  <span className="absolute inset-x-2 -bottom-[13px] h-px bg-accent" aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/positions/new"
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-[#04120f] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-[background-color,transform] duration-200 hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)] active:translate-y-px"
        >
          <PlusIcon className="size-4" strokeWidth={2} />
          <span className="hidden sm:inline">거래 기록</span>
          <span className="sm:hidden">기록</span>
        </Link>
      </div>
    </header>
  );
}
