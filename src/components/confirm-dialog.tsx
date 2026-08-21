"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui";

/**
 * 되돌릴 수 없는 동작을 확인받는 모달.
 *
 * 네이티브 `<dialog>` 를 쓴다 — 포커스 트랩, Esc 닫기, 배경 비활성화를 브라우저가 처리해 준다.
 * (어노테이터 모달은 툴바·캔버스 단축키를 직접 다뤄야 해서 포털로 따로 구현돼 있다.)
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = "취소",
  pending = false,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // showModal 을 두 번 부르면 예외가 나므로 실제 상태와 다를 때만 전환한다.
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // 처리 중에는 Esc·배경 클릭으로 닫지 않는다. 결과를 보기 전에 창이 사라진다.
  const requestClose = () => {
    if (!pending) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // 기본 동작은 즉시 close 라서, 상태와 어긋나지 않게 우리가 직접 닫는다.
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        // dialog 자신이 타깃이면 배경(::backdrop)을 누른 것이다.
        if (event.target === dialogRef.current) requestClose();
      }}
      className="card m-auto w-[min(26rem,calc(100vw-2rem))] p-0 text-foreground backdrop:bg-background/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-5">
        <h2 id={titleId} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        {description ? <div className="mt-2 text-sm leading-relaxed text-muted">{description}</div> : null}
        {error ? <p className="mt-3 text-sm text-loss">{error}</p> : null}

        <div className="mt-5 flex justify-end gap-2">
          {/* 파괴적 동작이므로 초기 포커스는 취소에 둔다 (Enter 오타 방지). */}
          <Button variant="secondary" onClick={requestClose} disabled={pending} autoFocus>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
