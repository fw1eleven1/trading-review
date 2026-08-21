"use client";

import { useOptimistic, useTransition } from "react";

import { savePnlDisplay } from "@/app/settings/actions";
import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import type { AppSettings, PnlDisplay } from "@/lib/settings";

/** 켜짐/꺼짐 스위치 — 폼 제출 없이 즉시 반영되는 설정 전용 컨트롤 */
function Switch({
  checked,
  onChange,
  label,
  pending,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  pending: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={pending}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-60",
        checked ? "border-accent/40 bg-accent" : "border-border bg-surface-3",
      )}
    >
      <span
        className={cn(
          "size-4.5 rounded-full bg-background shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]",
          checked ? "translate-x-[1.4rem]" : "translate-x-[0.15rem]",
        )}
      />
    </button>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-6 px-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 max-w-[52ch] text-xs leading-relaxed text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}

const SAMPLE_AMOUNT = "375.5";
const SAMPLE_RATE = "12.42";

export function SettingsPanel({ settings }: { settings: AppSettings }) {
  const [pending, startTransition] = useTransition();
  // 서버 응답을 기다리는 동안에도 스위치가 즉시 움직이도록 낙관적 값을 쓴다.
  const [pnlDisplay, setPnlDisplay] = useOptimistic<PnlDisplay>(settings.pnlDisplay);

  const rateOnly = pnlDisplay === "rate";

  const toggle = (next: boolean) => {
    const value: PnlDisplay = next ? "rate" : "amount";
    startTransition(async () => {
      setPnlDisplay(value);
      await savePnlDisplay(value);
    });
  };

  return (
    <div className="space-y-4">
      <section className="card overflow-hidden">
        <header className="border-b border-border/70 bg-surface-2/30 px-4 py-2.5">
          <h2 className="eyebrow">Display · 표시 설정</h2>
        </header>

        <div className="divide-y divide-border/60">
          <SettingRow
            title="손익 금액 숨기기 (수익률만 표시)"
            description="캘린더·요약·거래 목록·상세에서 실현 손익금 대신 수익률(%)만 보여줍니다. 화면을 공유하거나 녹화할 때 계좌 규모를 노출하지 않으려면 켜두세요."
          >
            <Switch
              checked={rateOnly}
              onChange={toggle}
              label="손익 금액 숨기기"
              pending={pending}
            />
          </SettingRow>

          <div className="px-4 py-4">
            <p className="eyebrow">Preview · 미리보기</p>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-border/80 bg-surface-2/50 px-3.5 py-3">
              {rateOnly ? (
                <span className="num text-xl font-semibold tracking-tight text-win">{formatRate(SAMPLE_RATE)}</span>
              ) : (
                <>
                  <span className="num text-xl font-semibold tracking-tight text-win">
                    {formatMoney(SAMPLE_AMOUNT, { sign: true })}
                  </span>
                  <span className="num text-sm text-muted-strong">{formatRate(SAMPLE_RATE)}</span>
                </>
              )}
              <span className="text-[11px] text-muted/70">거래 한 건이 이렇게 표시됩니다</span>
            </div>
          </div>
        </div>
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-muted/80">
        손익금 입력란은 승·패 판정 기준이라 그대로 유지됩니다. 이 설정은 저장된 기록을 바꾸지 않고 표시 방식만
        바꾸며, 브라우저에 1년간 보관됩니다.
      </p>
    </div>
  );
}
