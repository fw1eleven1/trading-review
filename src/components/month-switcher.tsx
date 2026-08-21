"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { ChevronLeft, ChevronRight } from "@/components/icons";
import { cn } from "@/lib/cn";

export function MonthSwitcher({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const go = (deltaMonths: number) => {
    const base = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
    const params = new URLSearchParams({
      year: String(base.getUTCFullYear()),
      month: String(base.getUTCMonth() + 1),
    });
    startTransition(() => router.push(`/?${params}`));
  };

  const goToday = () => {
    const now = new Date();
    startTransition(() => router.push(`/?year=${now.getFullYear()}&month=${now.getMonth() + 1}`));
  };

  const stepClass =
    "grid size-8 place-items-center rounded-md text-muted transition-colors duration-200 hover:bg-surface-3 hover:text-foreground active:translate-y-px";

  return (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-lg border border-border bg-surface-2 p-1 transition-opacity",
        pending && "opacity-60",
      )}
      aria-busy={pending}
    >
      <button type="button" onClick={() => go(-1)} aria-label="이전 달" className={stepClass}>
        <ChevronLeft className="size-4" />
      </button>
      <button
        type="button"
        onClick={goToday}
        className="rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors duration-200 hover:bg-surface-3 hover:text-foreground active:translate-y-px"
      >
        이번 달
      </button>
      <button type="button" onClick={() => go(1)} aria-label="다음 달" className={stepClass}>
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
