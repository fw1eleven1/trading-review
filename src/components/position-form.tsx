"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { AlertIcon, TrendDown, TrendUp } from "@/components/icons";
import { ImageField } from "@/components/image-field";
import { TagPicker } from "@/components/tag-picker";
import { TickerCombobox } from "@/components/ticker-combobox";
import { Button, Field, Panel } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import type { PnlDisplay } from "@/lib/settings";
import { sanitizeDecimalInput } from "@/lib/number-input";
import { calculatePnlRate, judgeResult } from "@/lib/pnl";
import { fromLocalInputValue, toLocalInputValue } from "@/lib/timezone";
import type { PositionDto, TagDto } from "@/server/dto";

type Mode = "create" | "edit";

interface Props {
  mode: Mode;
  tags: TagDto[];
  tickers: string[];
  initial?: PositionDto;
  pnlDisplay?: PnlDisplay;
}

interface FormState {
  ticker: string;
  side: "LONG" | "SHORT";
  leverage: string;
  entryPrice: string;
  entryAt: string;
  entryImageUrl: string | null;
  withExit: boolean;
  exitPrice: string;
  exitAt: string;
  exitImageUrl: string | null;
  pnlAmount: string;
  entryMemo: string;
  exitMemo: string;
  tagIds: string[];
}

function initialState(initial?: PositionDto): FormState {
  if (!initial) {
    return {
      ticker: "",
      side: "LONG",
      leverage: "1",
      entryPrice: "",
      entryAt: toLocalInputValue(new Date()),
      entryImageUrl: null,
      withExit: false,
      exitPrice: "",
      exitAt: "",
      exitImageUrl: null,
      pnlAmount: "",
      entryMemo: "",
      exitMemo: "",
      tagIds: [],
    };
  }

  const trim = (value: string) => value.replace(/\.?0+$/, "") || "0";
  return {
    ticker: initial.ticker,
    side: initial.side,
    leverage: trim(initial.leverage),
    entryPrice: trim(initial.entryPrice),
    entryAt: toLocalInputValue(new Date(initial.entryAt)),
    entryImageUrl: initial.entryImageUrl,
    withExit: initial.status === "CLOSED",
    exitPrice: initial.exitPrice ? trim(initial.exitPrice) : "",
    exitAt: initial.exitAt ? toLocalInputValue(new Date(initial.exitAt)) : "",
    exitImageUrl: initial.exitImageUrl,
    pnlAmount: initial.pnlAmount ? trim(initial.pnlAmount) : "",
    entryMemo: initial.entryMemo ?? "",
    exitMemo: initial.exitMemo ?? "",
    tagIds: initial.tags.map((tag) => tag.id),
  };
}

const LEVERAGE_PRESETS = ["1", "3", "5", "10"];

const isPositiveNumber = (value: string) => value.trim() !== "" && Number(value) > 0;
/** 손익금은 음수도 0 도 유효한 값이다. */
const isNumber = (value: string) => value.trim() !== "" && Number.isFinite(Number(value));

export function PositionForm({ mode, tags, tickers, initial, pnlDisplay = "amount" }: Props) {
  const router = useRouter();
  const rateOnly = pnlDisplay === "rate";
  const [form, setForm] = useState<FormState>(() => initialState(initial));
  // 프리셋에 없는 배율(예: 2.5x)로 저장된 기록을 열면 직접입력 상태로 시작한다.
  const [customLeverage, setCustomLeverage] = useState(() => !LEVERAGE_PRESETS.includes(form.leverage));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // 입력 즉시 손익을 미리 보여준다 (수익률은 서버와 동일한 공식, 손익금은 입력값 그대로).
  const preview = useMemo(() => {
    if (!form.withExit) return null;
    if (!isPositiveNumber(form.entryPrice) || !isPositiveNumber(form.exitPrice)) return null;
    if (!isPositiveNumber(form.leverage)) return null;
    try {
      const pnlRate = calculatePnlRate({
        side: form.side,
        entryPrice: form.entryPrice,
        exitPrice: form.exitPrice,
        leverage: form.leverage,
      });
      const pnlAmount = isNumber(form.pnlAmount) ? form.pnlAmount : null;
      return { pnlRate, pnlAmount, result: pnlAmount ? judgeResult(pnlAmount) : null };
    } catch {
      return null;
    }
  }, [form.withExit, form.side, form.entryPrice, form.exitPrice, form.leverage, form.pnlAmount]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      ticker: form.ticker.trim(),
      side: form.side,
      leverage: form.leverage.trim() || "1",
      entryPrice: form.entryPrice.trim(),
      entryAt: fromLocalInputValue(form.entryAt).toISOString(),
      entryImageUrl: form.entryImageUrl,
      entryMemo: form.entryMemo.trim() || null,
      tagIds: form.tagIds,
      exitPrice: form.withExit ? form.exitPrice.trim() : null,
      exitAt: form.withExit && form.exitAt ? fromLocalInputValue(form.exitAt).toISOString() : null,
      exitImageUrl: form.withExit ? form.exitImageUrl : null,
      pnlAmount: form.withExit ? form.pnlAmount.trim() : null,
      exitMemo: form.withExit ? form.exitMemo.trim() || null : null,
    };

    try {
      const position =
        mode === "create"
          ? await apiJson<PositionDto>("/api/v1/positions", {
              method: "POST",
              body: JSON.stringify(payload),
            })
          : await apiJson<PositionDto>(`/api/v1/positions/${initial!.id}`, {
              method: "PATCH",
              body: JSON.stringify(payload),
            });

      router.push(`/positions/${position.id}`);
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiClientError) {
        setError(cause.message);
        if (cause.details) {
          setFieldErrors(Object.fromEntries(cause.details.map((d) => [d.path, d.message])));
        }
      } else {
        setError("저장에 실패했습니다.");
      }
      setSubmitting(false);
    }
  };

  return (
    <form
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="space-y-5">
        <Panel title="OPEN · 진입" bodyClassName="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="티커 / 종목" required error={fieldErrors.ticker}>
              <TickerCombobox
                value={form.ticker}
                onChange={(ticker) => set("ticker", ticker)}
                tickers={tickers}
                maxLength={50}
                placeholder="BTC/USDT"
              />
            </Field>

            <Field label="포지션 방향" required>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-2 p-1">
                {(["LONG", "SHORT"] as const).map((side) => {
                  const DirectionIcon = side === "LONG" ? TrendUp : TrendDown;
                  return (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={form.side === side}
                      onClick={() => set("side", side)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors duration-200 active:translate-y-px",
                        form.side === side
                          ? "bg-surface-3 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                          : "text-muted hover:text-foreground",
                      )}
                    >
                      <DirectionIcon className="size-4" />
                      {side === "LONG" ? "롱" : "숏"}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="진입 가격" required error={fieldErrors.entryPrice}>
              <input
                className="field num"
                inputMode="decimal"
                value={form.entryPrice}
                placeholder="62000.5"
                onChange={(event) => set("entryPrice", sanitizeDecimalInput(event.target.value))}
              />
            </Field>

            <Field label="레버리지" hint="기본 1배" error={fieldErrors.leverage}>
              <div className="grid grid-cols-5 gap-1 rounded-lg border border-border bg-surface-2 p-1">
                {LEVERAGE_PRESETS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setCustomLeverage(false);
                      set("leverage", value);
                    }}
                    className={cn(
                      "num rounded-md py-1.5 text-xs font-medium transition-colors",
                      !customLeverage && form.leverage === value
                        ? "bg-surface-3 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    {value}x
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomLeverage(true)}
                  className={cn(
                    "rounded-md px-1 py-1.5 text-xs font-medium transition-colors",
                    customLeverage
                      ? "bg-surface-3 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  직접입력
                </button>
              </div>
              {customLeverage ? (
                <input
                  className="field num mt-1.5"
                  inputMode="decimal"
                  value={form.leverage}
                  placeholder="12.5"
                  onChange={(event) => set("leverage", sanitizeDecimalInput(event.target.value))}
                />
              ) : null}
            </Field>

            <Field label="진입 일시" required error={fieldErrors.entryAt}>
              <input
                type="datetime-local"
                className="field num"
                value={form.entryAt}
                onChange={(event) => set("entryAt", event.target.value)}
              />
            </Field>
          </div>

          <TagPicker tags={tags} selected={form.tagIds} onChange={(tagIds) => set("tagIds", tagIds)} />

          <Field label="진입 근거" hint="왜 들어갔는지 — 시나리오와 대응 계획까지 적어두면 복기에 도움이 됩니다.">
            <textarea
              className="field min-h-24 resize-y leading-relaxed"
              value={form.entryMemo}
              maxLength={5000}
              placeholder="예: 4시간봉 지지선 3차 터치 + 거래량 증가. 이탈 시 손절, 전고점에서 절반 익절."
              onChange={(event) => set("entryMemo", event.target.value)}
            />
          </Field>
        </Panel>

        <Panel title="CLOSE · 종료" bodyClassName="space-y-4 p-4">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-surface-2/40 px-3.5 py-3 transition-colors duration-200 hover:border-border-strong">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--accent)]"
              checked={form.withExit}
              onChange={(event) => set("withExit", event.target.checked)}
            />
            <span>
              <span className="block text-sm font-medium">종료 정보도 함께 기록</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                체크를 해제하면 진행중(Open) 포지션으로 저장되고, 나중에 종료 기록을 추가할 수 있습니다.
              </span>
            </span>
          </label>

          {form.withExit ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="종료 가격" required error={fieldErrors.exitPrice}>
                  <input
                    className="field num"
                    inputMode="decimal"
                    value={form.exitPrice}
                    placeholder="64500"
                    onChange={(event) => set("exitPrice", sanitizeDecimalInput(event.target.value))}
                  />
                </Field>
                <Field label="종료 일시" required error={fieldErrors.exitAt}>
                  <input
                    type="datetime-local"
                    className="field num"
                    value={form.exitAt}
                    onChange={(event) => set("exitAt", event.target.value)}
                  />
                </Field>
                <Field
                  label="실현 손익금"
                  required
                  hint="손실은 -1200 처럼 음수로 입력"
                  error={fieldErrors.pnlAmount}
                >
                  <input
                    className="field num"
                    inputMode="decimal"
                    value={form.pnlAmount}
                    placeholder="375.5"
                    onChange={(event) => set("pnlAmount", sanitizeDecimalInput(event.target.value, { signed: true }))}
                  />
                </Field>
              </div>

              <Field label="종료 근거" hint="계획대로 나왔는지, 아니면 무엇이 달랐는지 남겨두세요.">
                <textarea
                  className="field min-h-24 resize-y leading-relaxed"
                  value={form.exitMemo}
                  maxLength={5000}
                  placeholder="예: 목표가 도달해 계획대로 익절. 다음엔 분할 익절 비중을 늘려볼 것."
                  onChange={(event) => set("exitMemo", event.target.value)}
                />
              </Field>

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
                    <span className="text-[11px] text-muted/70">수익률은 가격·레버리지 기준 단순 계산</span>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </Panel>
      </div>

      <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
        <Panel title="Chart · 차트 스크린샷" bodyClassName="space-y-4 p-4">
          <ImageField
            label="진입 차트"
            hint="PNG · JPEG · WebP"
            value={form.entryImageUrl}
            onChange={(url) => set("entryImageUrl", url)}
          />
          {form.withExit ? (
            <ImageField
              label="종료 차트"
              hint="PNG · JPEG · WebP"
              value={form.exitImageUrl}
              onChange={(url) => set("exitImageUrl", url)}
            />
          ) : null}
        </Panel>

        {error ? (
          <p className="flex items-center gap-2 rounded-lg border border-loss/35 bg-loss-soft/30 px-3 py-2 text-sm text-loss">
            <AlertIcon className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <div className="flex gap-2">
          <Button type="submit" disabled={submitting} className="flex-1">
            {submitting ? "저장 중…" : mode === "create" ? "기록 저장" : "변경 사항 저장"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => router.back()} disabled={submitting}>
            취소
          </Button>
        </div>
      </div>
    </form>
  );
}
