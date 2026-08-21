"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";

export function DeletePositionButton({ positionId }: { positionId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);

  const remove = async () => {
    setPending(true);
    try {
      await apiJson(`/api/v1/positions/${positionId}`, { method: "DELETE" });
      router.push("/positions");
      router.refresh();
    } catch (cause) {
      alert(cause instanceof ApiClientError ? cause.message : "삭제에 실패했습니다.");
      setPending(false);
      setConfirming(false);
    }
  };

  if (!confirming) {
    return (
      <Button variant="ghost" onClick={() => setConfirming(true)}>
        <TrashIcon className="size-4" />
        삭제
      </Button>
    );
  }

  return (
    <span className="flex items-center gap-1">
      <Button variant="danger" onClick={() => void remove()} disabled={pending}>
        {pending ? "삭제 중…" : "정말 삭제"}
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
        취소
      </Button>
    </span>
  );
}
