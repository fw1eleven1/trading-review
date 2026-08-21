"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";

export function DeletePositionButton({ positionId, ticker }: { positionId: string; ticker?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      await apiJson(`/api/v1/positions/${positionId}`, { method: "DELETE" });
      router.push("/positions");
      router.refresh();
    } catch (cause) {
      // 모달은 열어 둔 채 사유를 보여준다 — 다시 시도하거나 취소할 수 있다.
      setError(cause instanceof ApiClientError ? cause.message : "삭제에 실패했습니다.");
      setPending(false);
    }
  };

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <TrashIcon className="size-4" />
        삭제
      </Button>

      <ConfirmDialog
        open={open}
        title="이 거래 기록을 삭제할까요?"
        description={
          <>
            {ticker ? <span className="num text-foreground">{ticker}</span> : null}
            {ticker ? " 기록을 삭제합니다. " : null}
            삭제하면 되돌릴 수 없고, 첨부한 차트 이미지도 함께 지워집니다.
          </>
        }
        confirmLabel="삭제"
        pendingLabel="삭제 중…"
        pending={pending}
        error={error}
        onConfirm={() => void remove()}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
      />
    </>
  );
}
