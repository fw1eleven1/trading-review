"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { AlertIcon } from "@/components/icons";
import { ImageField } from "@/components/image-field";
import { Button, Field } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import { sanitizeDecimalInput } from "@/lib/number-input";
import { calculatePnlRate, judgeResult } from "@/lib/pnl";
import type { PnlDisplay } from "@/lib/settings";
import { fromLocalInputValue, toLocalInputValue } from "@/lib/timezone";
import type { PositionDto } from "@/server/dto";

/** PRD 2.1 — 오픈 포지션에 종료 정보를 나중에 붙이는 경로 */
export function ClosePositionPanel({
  position,
  pnlDisplay = "amount",
}: {
  position: PositionDto;
  pnlDisplay?: PnlDisplay;
}) {
  const rateOnly = pnlDisplay === "rate";
  const router = useRouter();
  const [exitPrice, setExitPrice] = useState("");
  const [pnlAmount, setPnlAmount] = useState("");
  const [exitAt, setExitAt] = useState(() => toLocalInputValue(new Date()));
  const [exitImageUrl, setExitImageUrl] = useState<string | null>(null);
  const [exitMemo, setExitMemo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!exitPrice.trim() || Number(exitPrice) <= 0) return null;
    try {
      const pnlRate = calculatePnlRate({
        side: position.side,
        entryPrice: position.entryPrice,
        exitPrice,
        leverage: position.leverage,
      });
      // 손익금은 수량이 없어 계산할 수 없으므로 입력값을 그대로 쓴다.
      const amount = pnlAmount.trim() !== "" && Number.isFinite(Number(pnlAmount)) ? pnlAmount : null;
      return { pnlRate, pnlAmount: amount, result: amount ? judgeResult(amount) : null };
    } catch {
      return null;
    }
  }, [exitPrice, pnlAmount, position]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await apiJson(`/api/v1/positions/${position.id}/close`, {
        method: "PATCH",
        body: JSON.stringify({
          exitPrice: exitPrice.trim(),
          exitAt: fromLocalInputValue(exitAt).toISOString(),
          pnlAmount: pnlAmount.trim(),
          exitImageUrl,
          exitMemo: exitMemo.trim() || null,
        }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "종료 기록에 실패했습니다.");
      setSubmitting(false);
    }
  };

  return (
    <form
      className="card sticky top-20 overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <header className="border-b border-border/70 bg-surface-2/30 px-4 py-2.5">
        <h2 className="eyebrow">CLOSE · 종료 기록</h2>
      </header>

      <div className="space-y-4 p-4">
        <div className="space-y-3">
          <Field label="종료 가격" required>
            <input
              className="field num"
              inputMode="decimal"
              value={exitPrice}
              placeholder="64500"
              onChange={(event) => setExitPrice(sanitizeDecimalInput(event.target.value))}
            />
          </Field>
          <Field label="종료 일시" required>
            <input
              type="datetime-local"
              className="field num"
              value={exitAt}
              onChange={(event) => setExitAt(event.target.value)}
            />
          </Field>
          <Field label="실현 손익금" required hint="손실은 -1200 처럼 음수로 입력">
            <input
              className="field num"
              inputMode="decimal"
              value={pnlAmount}
              placeholder="375.5"
              onChange={(event) => setPnlAmount(sanitizeDecimalInput(event.target.value, { signed: true }))}
            />
          </Field>
        </div>

        <Field label="종료 근거" hint="계획대로 나왔는지, 무엇이 달랐는지 남겨두세요.">
          <textarea
            className="field min-h-24 resize-y leading-relaxed"
            value={exitMemo}
            maxLength={5000}
            placeholder="예: 손절 라인 이탈로 계획대로 정리. 진입 타이밍이 반 박자 빨랐음."
            onChange={(event) => setExitMemo(event.target.value)}
          />
        </Field>

        <ImageField label="종료 차트" value={exitImageUrl} onChange={setExitImageUrl} hint="PNG · JPEG · WebP" />

        {preview ? (
          <div className="rounded-lg border border-border/80 bg-surface-2/50 px-3.5 py-3">
            <p className="eyebrow">Preview · 예상 결과</p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              {rateOnly ? (
                <span
                  className={cn(
                    "num text-xl font-semibold tracking-tight",
                    preview.result === "WIN" ? "text-win" : preview.result === "LOSS" ? "text-loss" : "text-draw",
                  )}
                >
                  {formatRate(preview.pnlRate)}
                </span>
              ) : (
                <>
                  <span
                    className={cn(
                      "num text-xl font-semibold tracking-tight",
                      preview.result === "WIN" ? "text-win" : preview.result === "LOSS" ? "text-loss" : "text-draw",
                    )}
                  >
                    {formatMoney(preview.pnlAmount, { sign: true })}
                  </span>
                  <span className="num text-sm text-muted-strong">{formatRate(preview.pnlRate)}</span>
                </>
              )}
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="flex items-center gap-2 rounded-lg border border-loss/35 bg-loss-soft/30 px-3 py-2 text-sm text-loss">
            <AlertIcon className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={submitting || !exitPrice.trim() || !pnlAmount.trim()} className="w-full">
          {submitting ? "저장 중…" : "종료 확정"}
        </Button>
      </div>
    </form>
  );
}
