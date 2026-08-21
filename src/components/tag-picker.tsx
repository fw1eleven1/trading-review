"use client";

import { useState } from "react";

import { Button } from "@/components/ui";
import { ApiClientError, apiJson } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { TagDto } from "@/server/dto";

interface Props {
  tags: TagDto[];
  selected: string[];
  onChange: (tagIds: string[]) => void;
}

/** PRD 2.1 — 진입 근거 태그 다중 선택 + 즉석 추가 */
export function TagPicker({ tags, selected, onChange }: Props) {
  const [options, setOptions] = useState(tags);
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((tagId) => tagId !== id) : [...selected, id]);
  };

  const createTag = async () => {
    const name = draft.trim();
    if (!name) return;

    const existing = options.find((tag) => tag.name === name);
    if (existing) {
      if (!selected.includes(existing.id)) toggle(existing.id);
      setDraft("");
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const tag = await apiJson<TagDto>("/api/v1/tags", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setOptions((prev) => [...prev, tag].sort((a, b) => a.name.localeCompare(b.name, "ko")));
      onChange([...selected, tag.id]);
      setDraft("");
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "태그를 추가하지 못했습니다.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-muted">진입 근거 태그</span>

      <div className="flex flex-wrap gap-1.5">
        {options.map((tag) => {
          const active = selected.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => toggle(tag.id)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors",
                active
                  ? "border-accent/50 bg-accent/15 text-accent"
                  : "border-border bg-surface-2 text-muted hover:text-foreground",
              )}
            >
              {tag.name}
            </button>
          );
        })}
        {options.length === 0 ? <span className="text-xs text-muted">등록된 태그가 없습니다.</span> : null}
      </div>

      <div className="mt-2 flex gap-1.5">
        <input
          className="field"
          value={draft}
          maxLength={50}
          placeholder="새 태그 입력 후 Enter"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void createTag();
            }
          }}
        />
        <Button type="button" variant="secondary" onClick={() => void createTag()} disabled={creating || !draft.trim()}>
          추가
        </Button>
      </div>

      {error ? <p className="mt-1 text-xs text-loss">{error}</p> : null}
    </div>
  );
}
