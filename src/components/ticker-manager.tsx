"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { AlertIcon, ChartIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { Button, EmptyState } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import type { TickerDto } from "@/server/dto";

export function TickerManager({ initialTickers }: { initialTickers: TickerDto[] }) {
  const router = useRouter();
  const [tickers, setTickers] = useState(initialTickers);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 삭제 확인 모달의 대상. null 이면 닫힌 상태다.
  const [target, setTarget] = useState<TickerDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const create = async () => {
    // 서버도 대문자로 정규화하지만, 목록에 바로 넣을 값이라 여기서도 맞춰 둔다.
    const symbol = draft.trim().toUpperCase();
    if (!symbol) return;
    setBusy(true);
    setError(null);
    try {
      const ticker = await apiJson<TickerDto>("/api/v1/tickers", {
        method: "POST",
        body: JSON.stringify({ symbol }),
      });
      setTickers((prev) => [...prev, ticker].sort((a, b) => a.symbol.localeCompare(b.symbol)));
      setDraft("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "티커를 등록하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!target) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiJson(`/api/v1/tickers/${target.id}`, { method: "DELETE" });
      setTickers((prev) => prev.filter((item) => item.id !== target.id));
      setTarget(null);
      router.refresh();
    } catch (cause) {
      // 모달은 열어 둔 채 사유를 보여준다 — 다시 시도하거나 취소할 수 있다.
      setDeleteError(cause instanceof ApiClientError ? cause.message : "티커를 삭제하지 못했습니다.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-2 p-3 sm:flex-row">
        <input
          className="field num uppercase"
          value={draft}
          maxLength={50}
          placeholder="새 티커 (예: BTCUSDT)"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void create();
            }
          }}
        />
        <Button type="button" onClick={() => void create()} disabled={busy || !draft.trim()} className="sm:px-5">
          <PlusIcon className="size-4" strokeWidth={2} />
          등록
        </Button>
      </div>

      {error ? (
        <p className="flex items-center gap-2 rounded-lg border border-loss/35 bg-loss-soft/30 px-3 py-2 text-sm text-loss">
          <AlertIcon className="size-4 shrink-0" />
          {error}
        </p>
      ) : null}

      {tickers.length === 0 ? (
        <EmptyState
          title="등록된 티커가 없습니다."
          description="자주 거래하는 종목을 먼저 등록해 두면, 첫 거래를 기록할 때부터 자동완성 목록에 뜹니다."
          icon={<ChartIcon className="size-5" />}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/70 bg-surface-2/30 px-4 py-2.5">
            <span className="eyebrow">Tickers</span>
            <span className="num text-[11px] text-muted">{tickers.length}개</span>
          </div>
          <ul className="divide-y divide-border/60">
            {tickers.map((ticker, index) => (
              <li
                key={ticker.id}
                style={{ "--i": Math.min(index, 12) } as React.CSSProperties}
                className="rise group flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-200 hover:bg-surface-2/50"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="size-1.5 shrink-0 rounded-full bg-accent/70" />
                  <span className="num truncate text-sm">{ticker.symbol}</span>
                </span>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="num text-xs text-muted">{ticker.usageCount}건</span>
                  <button
                    type="button"
                    onClick={() => setTarget(ticker)}
                    disabled={busy || deleting}
                    aria-label={`${ticker.symbol} 티커 삭제`}
                    className="grid size-7 place-items-center rounded-md text-muted/50 transition-colors duration-200 hover:bg-loss-soft/40 hover:text-loss disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <TrashIcon className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={target !== null}
        title="이 티커를 삭제할까요?"
        description={
          target ? (
            <>
              <span className="num text-foreground">{target.symbol}</span> 을(를) 등록 목록에서 지웁니다.{" "}
              {target.usageCount > 0
                ? `이미 기록한 거래 ${target.usageCount}건은 그대로 남고, 그 기록 때문에 자동완성 후보에도 계속 나옵니다.`
                : "자동완성 후보에서 사라집니다."}
            </>
          ) : null
        }
        confirmLabel="삭제"
        pendingLabel="삭제 중…"
        pending={deleting}
        error={deleteError}
        onConfirm={() => void remove()}
        onClose={() => {
          setTarget(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
