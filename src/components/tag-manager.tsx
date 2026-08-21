"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { AlertIcon, PlusIcon, TagIcon, TrashIcon } from "@/components/icons";
import { Button, EmptyState } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import type { TagDto } from "@/server/dto";

type TagWithUsage = TagDto & { usageCount: number };

export function TagManager({ initialTags }: { initialTags: TagWithUsage[] }) {
  const router = useRouter();
  const [tags, setTags] = useState(initialTags);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 삭제 확인 모달의 대상. null 이면 닫힌 상태다.
  const [target, setTarget] = useState<TagWithUsage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const create = async () => {
    const name = draft.trim();
    if (!name) return;
    setBusy(true);
    setError(null);
    try {
      const tag = await apiJson<TagDto>("/api/v1/tags", { method: "POST", body: JSON.stringify({ name }) });
      setTags((prev) => [...prev, { ...tag, usageCount: 0 }].sort((a, b) => a.name.localeCompare(b.name, "ko")));
      setDraft("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "태그를 추가하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!target) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiJson(`/api/v1/tags/${target.id}`, { method: "DELETE" });
      setTags((prev) => prev.filter((item) => item.id !== target.id));
      setTarget(null);
      router.refresh();
    } catch (cause) {
      // 모달은 열어 둔 채 사유를 보여준다 — 다시 시도하거나 취소할 수 있다.
      setDeleteError(cause instanceof ApiClientError ? cause.message : "태그를 삭제하지 못했습니다.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-2 p-3 sm:flex-row">
        <input
          className="field"
          value={draft}
          maxLength={50}
          placeholder="새 태그 이름 (예: 이평선 눌림목)"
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
          추가
        </Button>
      </div>

      {error ? (
        <p className="flex items-center gap-2 rounded-lg border border-loss/35 bg-loss-soft/30 px-3 py-2 text-sm text-loss">
          <AlertIcon className="size-4 shrink-0" />
          {error}
        </p>
      ) : null}

      {tags.length === 0 ? (
        <EmptyState
          title="등록된 태그가 없습니다."
          description="자주 쓰는 진입 근거를 태그로 만들어 두면, 어떤 셋업이 실제로 수익을 냈는지 나중에 비교할 수 있습니다."
          icon={<TagIcon className="size-5" />}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/70 bg-surface-2/30 px-4 py-2.5">
            <span className="eyebrow">Tags</span>
            <span className="num text-[11px] text-muted">{tags.length}개</span>
          </div>
          <ul className="divide-y divide-border/60">
            {tags.map((tag, index) => (
              <li
                key={tag.id}
                style={{ "--i": Math.min(index, 12) } as React.CSSProperties}
                className="rise group flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-200 hover:bg-surface-2/50"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="size-1.5 shrink-0 rounded-full bg-accent/70" />
                  <span className="truncate text-sm">{tag.name}</span>
                </span>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="num text-xs text-muted">{tag.usageCount}건</span>
                  <button
                    type="button"
                    onClick={() => setTarget(tag)}
                    disabled={busy || deleting}
                    aria-label={`${tag.name} 태그 삭제`}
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
        title="이 태그를 삭제할까요?"
        description={
          target ? (
            <>
              <span className="text-foreground">{target.name}</span> 태그를 삭제합니다.{" "}
              {target.usageCount > 0
                ? `거래 ${target.usageCount}건에 연결되어 있고, 삭제하면 그 연결도 함께 사라집니다. 거래 기록 자체는 남습니다.`
                : "아직 연결된 거래는 없습니다."}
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
