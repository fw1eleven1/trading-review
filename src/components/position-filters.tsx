"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { cn } from "@/lib/cn";
import type { TagDto } from "@/server/dto";

const STATUS_OPTIONS = [
  { value: "", label: "전체" },
  { value: "OPEN", label: "진행중" },
  { value: "CLOSED", label: "종료" },
] as const;

const RESULT_OPTIONS = [
  { value: "", label: "전체" },
  { value: "WIN", label: "승" },
  { value: "LOSS", label: "패" },
  { value: "DRAW", label: "무" },
] as const;

export function PositionFilters({ tags, tickers }: { tags: TagDto[]; tickers: string[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const current = (key: string) => searchParams.get(key) ?? "";

  const apply = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    startTransition(() => router.push(`/positions?${params}`));
  };

  const hasFilters = ["status", "result", "ticker", "tagId", "from", "to"].some((key) => current(key));

  return (
    <div
      className={cn("card overflow-hidden transition-opacity", pending && "opacity-60")}
      aria-busy={pending}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="eyebrow">상태</span>
          <FilterGroup options={STATUS_OPTIONS} value={current("status")} onChange={(value) => apply("status", value)} />
        </div>
        <div className="flex items-center gap-2">
          <span className="eyebrow">결과</span>
          <FilterGroup options={RESULT_OPTIONS} value={current("result")} onChange={(value) => apply("result", value)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 bg-surface-2/20 px-4 py-3">
        <select
          className="field max-w-44"
          aria-label="종목 필터"
          value={current("ticker")}
          onChange={(e) => apply("ticker", e.target.value)}
        >
          <option value="">모든 종목</option>
          {tickers.map((ticker) => (
            <option key={ticker} value={ticker}>
              {ticker}
            </option>
          ))}
        </select>

        <select
          className="field max-w-52"
          aria-label="태그 필터"
          value={current("tagId")}
          onChange={(e) => apply("tagId", e.target.value)}
        >
          <option value="">모든 태그</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="시작일"
            className="field num max-w-40"
            value={current("from").slice(0, 10)}
            onChange={(e) => apply("from", e.target.value ? `${e.target.value}T00:00:00` : "")}
          />
          <span className="text-xs text-muted/60">—</span>
          <input
            type="date"
            aria-label="종료일"
            className="field num max-w-40"
            value={current("to").slice(0, 10)}
            onChange={(e) => apply("to", e.target.value ? `${e.target.value}T23:59:59` : "")}
          />
        </div>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => startTransition(() => router.push("/positions"))}
            className="ml-auto rounded-md border border-border px-2.5 py-1.5 text-xs text-muted transition-colors duration-200 hover:border-loss/40 hover:text-loss active:translate-y-px"
          >
            필터 초기화
          </button>
        ) : null}
      </div>
    </div>
  );
}

function FilterGroup({
  options,
  value,
  onChange,
}: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-[0.3rem] px-2.5 py-1 text-xs transition-colors duration-200 active:translate-y-px",
            value === option.value
              ? "bg-surface-3 font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              : "text-muted hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
