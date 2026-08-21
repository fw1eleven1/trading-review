"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { AnnotatorModal } from "@/components/annotator/annotator-modal";
import { ImageIcon, PlusIcon } from "@/components/icons";
import { ApiClientError, uploadImage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import {
  ClipboardImageError,
  canReadClipboard,
  hasTextPayload,
  imageFromDataTransfer,
  readClipboardImage,
} from "@/lib/clipboard-image";

interface Props {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  hint?: string;
}

/**
 * 한 화면에 여러 ImageField 가 있을 수 있어(진입/종료 차트) document 붙여넣기의 대상을 하나로 좁힌다.
 * 마지막으로 포인터가 올라갔거나 포커스된 필드가 우선, 필드가 하나뿐이면 그 필드가 받는다.
 */
const MOUNTED = new Set<string>();
let preferredFieldId: string | null = null;

function isPasteTarget(id: string): boolean {
  if (preferredFieldId && MOUNTED.has(preferredFieldId)) return preferredFieldId === id;
  return MOUNTED.size === 1 && MOUNTED.has(id);
}

/** 클립보드 지원 여부는 브라우저에서만 알 수 있어 하이드레이션 이후에 확정한다. */
const subscribeNever = () => () => {};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement
  );
}

/**
 * 차트 스크린샷 필드.
 * 파일 선택 · 클립보드 붙여넣기 · 드래그 앤 드롭 → 어노테이션 에디터 → 합성 결과(WebP)만 업로드한다. (TRD 4)
 */
export function ImageField({ label, value, onChange, hint }: Props) {
  const fieldId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<File | string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const clipboardReadable = useSyncExternalStore(subscribeNever, canReadClipboard, () => false);

  useEffect(() => {
    MOUNTED.add(fieldId);
    return () => {
      MOUNTED.delete(fieldId);
      if (preferredFieldId === fieldId) preferredFieldId = null;
    };
  }, [fieldId]);

  const claim = useCallback(() => {
    preferredFieldId = fieldId;
  }, [fieldId]);

  // 모달이 떠 있는 동안에는 에디터가 붙여넣기를 다루도록 두고, 여기서는 받지 않는다.
  useEffect(() => {
    if (source) return;

    const handlePaste = (event: ClipboardEvent) => {
      if (!isPasteTarget(fieldId)) return;
      if (isEditableTarget(event.target) && hasTextPayload(event.clipboardData)) return;

      const file = imageFromDataTransfer(event.clipboardData);
      if (!file) return;

      event.preventDefault();
      setError(null);
      setSource(file);
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [fieldId, source]);

  const pasteFromClipboard = async () => {
    claim();
    setError(null);
    try {
      setSource(await readClipboardImage());
    } catch (cause) {
      setError(
        cause instanceof ClipboardImageError ? cause.message : "클립보드에서 이미지를 가져오지 못했습니다.",
      );
    }
  };

  const handleSave = async (blob: Blob) => {
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadImage(blob);
      onChange(url);
      setSource(null);
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "이미지 업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div onPointerEnter={claim} onFocusCapture={claim}>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        {value ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSource(value)}
              className="text-xs text-accent hover:underline"
            >
              편집
            </button>
            <span className="text-xs text-border">|</span>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="text-xs text-muted hover:text-loss"
            >
              삭제
            </button>
          </div>
        ) : null}
      </div>

      {value ? (
        // 사용자 업로드 이미지는 크기를 알 수 없어 next/image 대신 <img> 를 쓴다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt={label}
          className="w-full cursor-zoom-in rounded-lg border border-border object-contain transition-colors duration-200 hover:border-accent/40"
          onClick={() => setSource(value)}
        />
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = imageFromDataTransfer(event.dataTransfer);
            if (file) {
              setError(null);
              setSource(file);
            } else {
              setError("PNG · JPEG · WebP 이미지만 추가할 수 있습니다.");
            }
          }}
          className={cn(
            "rounded-lg border border-dashed bg-surface-2/40 transition-colors",
            dragging ? "border-accent bg-accent/5" : "border-border",
          )}
        >
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="group grid w-full place-items-center gap-1.5 px-4 pb-2 pt-8 text-sm text-muted transition-colors duration-200 hover:text-foreground disabled:opacity-60"
          >
            <span className="grid size-9 place-items-center rounded-lg border border-border bg-surface-2 text-muted transition-colors duration-200 group-hover:border-accent/40 group-hover:text-accent">
              <PlusIcon className="size-4" />
            </span>
            <span>{uploading ? "업로드 중…" : "차트 스크린샷 추가"}</span>
            {hint ? <span className="text-xs text-muted/70">{hint}</span> : null}
          </button>
          <div className="flex items-center justify-center gap-1 pb-6 text-xs text-muted/70">
            {clipboardReadable ? (
              <>
                <button
                  type="button"
                  onClick={pasteFromClipboard}
                  disabled={uploading}
                  className="text-accent hover:underline disabled:opacity-60"
                >
                  클립보드에서 붙여넣기
                </button>
                <span>· 드래그 앤 드롭</span>
              </>
            ) : (
              <span>드래그 앤 드롭</span>
            )}
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) setSource(file);
          event.target.value = "";
        }}
      />

      {error ? <p className="mt-1 text-xs text-loss">{error}</p> : null}

      {source ? (
        <AnnotatorModal source={source} onCancel={() => setSource(null)} onSave={handleSave} />
      ) : null}
    </div>
  );
}

/**
 * 읽기 전용 이미지 미리보기.
 * 나란히 놓인 다른 미리보기와 높이를 맞추려고 컨테이너를 꽉 채운다. (부모가 flex 컬럼일 때)
 */
export function ImagePreview({ label, url }: { label: string; url: string | null }) {
  if (!url) {
    return (
      <div className="grid h-full min-h-32 place-items-center content-center gap-2 rounded-lg border border-dashed border-border bg-surface-2/25 px-4 py-10 text-xs text-muted/70">
        <ImageIcon className="size-5" />
        {label} 이미지 없음
      </div>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={label} className="w-full rounded-lg border border-border object-contain" />
    </a>
  );
}
