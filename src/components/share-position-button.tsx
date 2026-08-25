"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { CheckIcon, CopyIcon, ShareIcon } from "@/components/icons";
import { Button } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import type { ShareDto } from "@/server/dto";

/** 절대 URL 은 브라우저에서만 알 수 있어 하이드레이션 이후에 확정한다. */
const subscribeNever = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/**
 * 거래 상세를 로그인 없이 볼 수 있는 링크를 발급/회수한다.
 *
 * 링크를 만들 때 손익금 노출 여부를 고르게 하고, 기본값은 앱의 손익 표시 설정을 따른다.
 * 절대 URL 은 브라우저에서 조립한다 — 서버에 배포 도메인을 따로 설정하지 않아도 된다.
 */
export function SharePositionButton({
  positionId,
  initialShare,
  defaultHideAmount,
}: {
  positionId: string;
  initialShare: ShareDto | null;
  /** 아직 공유하지 않은 기록의 손익금 숨김 기본값 (앱 표시 설정) */
  defaultHideAmount: boolean;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<ShareDto | null>(initialShare);
  const [hideAmount, setHideAmount] = useState(initialShare?.hideAmount ?? defaultHideAmount);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // 복사 표시는 잠깐만 띄운다.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const origin = useSyncExternalStore(subscribeNever, getOrigin, getServerOrigin);
  const shareUrl = share ? `${origin}${share.path}` : "";

  const requestClose = () => {
    if (pending) return;
    setOpen(false);
    setError(null);
  };

  const submit = async (nextHideAmount: boolean) => {
    setPending(true);
    setError(null);
    try {
      const result = await apiJson<ShareDto>(`/api/v1/positions/${positionId}/share`, {
        method: "POST",
        body: JSON.stringify({ hideAmount: nextHideAmount }),
      });
      setShare(result);
      setHideAmount(result.hideAmount);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "공유 링크를 만들지 못했습니다.");
    } finally {
      setPending(false);
    }
  };

  const revoke = async () => {
    setPending(true);
    setError(null);
    try {
      await apiJson(`/api/v1/positions/${positionId}/share`, { method: "DELETE" });
      setShare(null);
      setHideAmount(defaultHideAmount);
      setCopied(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "공유를 중지하지 못했습니다.");
    } finally {
      setPending(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      // 클립보드 권한이 없으면 사용자가 직접 선택해 복사할 수 있게 안내만 한다.
      setError("클립보드에 복사하지 못했습니다. 링크를 직접 선택해 복사해 주세요.");
    }
  };

  return (
    <>
      <Button variant={share ? "secondary" : "ghost"} onClick={() => setOpen(true)}>
        <ShareIcon className="size-4" />
        {share ? "공유 중" : "공유"}
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) requestClose();
        }}
        className="card m-auto w-[min(30rem,calc(100vw-2rem))] p-0 text-foreground backdrop:bg-background/75 backdrop:backdrop-blur-sm"
      >
        <div className="p-5">
          <h2 id={titleId} className="text-base font-semibold tracking-tight">
            거래 기록 공유
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            링크를 아는 사람은 <strong className="font-medium text-foreground">로그인 없이</strong> 이 거래의 상세
            내역과 차트 이미지를 볼 수 있습니다. 다른 기록은 공개되지 않습니다.
          </p>

          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-surface-2/40 px-3.5 py-3">
            <input
              type="checkbox"
              checked={hideAmount}
              disabled={pending}
              onChange={(event) => {
                const next = event.target.checked;
                setHideAmount(next);
                // 이미 공유 중이라면 토글 즉시 반영한다 — 따로 저장 버튼을 두지 않는다.
                if (share) void submit(next);
              }}
              className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
            />
            <span className="text-sm leading-relaxed">
              손익금 숨기기
              <span className="mt-0.5 block text-xs text-muted">
                금액을 감추고 수익률(%)만 보여줍니다. 계좌 규모를 노출하지 않으려면 켜두세요.
              </span>
            </span>
          </label>

          {share ? (
            <div className="mt-4">
              <p className="eyebrow mb-1.5">공유 링크</p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="field num min-w-0 flex-1 text-xs"
                  aria-label="공유 링크"
                />
                <Button variant="secondary" onClick={() => void copy()}>
                  {copied ? <CheckIcon className="size-4 text-win" /> : <CopyIcon className="size-4" />}
                  {copied ? "복사됨" : "복사"}
                </Button>
              </div>
            </div>
          ) : null}

          {error ? <p className="mt-3 text-sm text-loss">{error}</p> : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={requestClose} disabled={pending}>
              닫기
            </Button>
            {share ? (
              <Button variant="danger" onClick={() => void revoke()} disabled={pending}>
                {pending ? "처리 중…" : "공유 중지"}
              </Button>
            ) : (
              <Button onClick={() => void submit(hideAmount)} disabled={pending}>
                {pending ? "만드는 중…" : "링크 만들기"}
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
