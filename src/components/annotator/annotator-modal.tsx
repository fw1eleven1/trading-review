"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { DEFAULT_ZOOM, PALETTE, STROKE_WIDTHS, TOOLS, ZOOM_LEVELS, type ToolId } from "@/components/annotator/shapes";
import { TOOL_ICONS } from "@/components/annotator/tool-icons";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

const AnnotatorCanvas = dynamic(
  () => import("@/components/annotator/annotator-canvas").then((m) => m.AnnotatorCanvas),
  {
    ssr: false,
    loading: () => <div className="h-96 rounded bg-surface-2" />,
  },
);

type CanvasActions = {
  undo: () => void;
  redo: () => void;
  clear: () => void;
  deleteSelected: () => void;
  applyColor: (color: string) => void;
  applyStrokeWidth: (strokeWidth: number) => void;
  exportBlob: () => Promise<Blob>;
};

interface CanvasState {
  canUndo: boolean;
  canRedo: boolean;
  hasShapes: boolean;
  hasSelection: boolean;
}

interface Props {
  /** 편집 대상 — 새로 고른 파일이거나 이미 저장된 이미지 URL */
  source: File | string;
  onCancel: () => void;
  onSave: (blob: Blob) => Promise<void> | void;
}

function useLoadedImage(source: File | string) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    const img = new window.Image();
    img.crossOrigin = "anonymous";

    img.onload = () => setImage(img);
    img.onerror = () => setError("이미지를 불러오지 못했습니다.");

    if (typeof source === "string") {
      img.src = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      img.src = objectUrl;
    }

    return () => {
      img.onload = null;
      img.onerror = null;
      // 로드가 끝나기 전에 revoke 하면 진행 중이던 요청이 실패 로그를 남긴다.
      img.removeAttribute("src");
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  return { image, error };
}

export function AnnotatorModal({ source, onCancel, onSave }: Props) {
  const { image, error } = useLoadedImage(source);

  const [tool, setTool] = useState<ToolId>("pen");
  const [color, setColor] = useState<string>(PALETTE[0]);
  const [strokeWidth, setStrokeWidth] = useState<number>(STROKE_WIDTHS[1]);
  const [canvasState, setCanvasState] = useState<CanvasState>({
    canUndo: false,
    canRedo: false,
    hasShapes: false,
    hasSelection: false,
  });
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);

  const zoomIndex = ZOOM_LEVELS.indexOf(zoom as (typeof ZOOM_LEVELS)[number]);
  const stepZoom = useCallback((direction: 1 | -1) => {
    setZoom((current) => {
      const index = ZOOM_LEVELS.indexOf(current as (typeof ZOOM_LEVELS)[number]);
      return ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, Math.max(0, index + direction))];
    });
  }, []);

  const isCustomColor = !(PALETTE as readonly string[]).includes(color);

  const actionsRef = useRef<CanvasActions | null>(null);
  const registerActions = useCallback((actions: CanvasActions) => {
    actionsRef.current = actions;
  }, []);
  const handleStateChange = useCallback((state: CanvasState) => {
    setCanvasState(state);
  }, []);

  useEffect(() => {
    // Esc 는 텍스트 입력 취소 등 캔버스 내부 동작에만 쓴다.
    // 편집 중 실수로 모달이 닫히면 작업이 통째로 날아가므로 여기서는 처리하지 않는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) actionsRef.current?.redo();
        else actionsRef.current?.undo();
        return;
      }
      // 편집 중에는 브라우저 확대 대신 캔버스 배율을 바꾼다.
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        stepZoom(1);
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        stepZoom(-1);
      } else if (event.key === "0") {
        event.preventDefault();
        setZoom(DEFAULT_ZOOM);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepZoom]);

  /** 색은 앞으로 그릴 도형과 지금 선택된 도형 양쪽에 적용한다. */
  const changeColor = (next: string) => {
    setColor(next);
    actionsRef.current?.applyColor(next);
  };

  const changeStrokeWidth = (next: number) => {
    setStrokeWidth(next);
    actionsRef.current?.applyStrokeWidth(next);
  };

  const handleSave = async () => {
    if (!actionsRef.current) return;
    setSaving(true);
    try {
      const blob = await actionsRef.current.exportBlob();
      await onSave(blob);
    } finally {
      setSaving(false);
    }
  };

  // 폼 내부에서 열리는 경우가 많아, DOM 상으로는 body 직속으로 렌더한다.
  // 이 모달은 사용자 인터랙션 이후에만 마운트되므로 서버에서는 렌더되지 않는다.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          {TOOLS.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => setTool(item.id)}
              className={cn(
                "grid size-8 place-items-center rounded text-sm transition-colors",
                tool === item.id ? "bg-accent text-background" : "text-muted hover:bg-surface-2 hover:text-foreground",
              )}
            >
              {TOOL_ICONS[item.id]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          {PALETTE.map((swatch) => (
            <button
              key={swatch}
              type="button"
              title={swatch}
              onClick={() => changeColor(swatch)}
              style={{ background: swatch }}
              className={cn(
                "size-6 rounded-full border transition-transform",
                color === swatch ? "scale-110 border-accent ring-2 ring-accent/40" : "border-border",
              )}
            />
          ))}
          {/* 팔레트에 없는 색을 고르면 이 스와치가 그 색을 그대로 보여준다. */}
          <label
            title="사용자 지정 색"
            style={{ background: color }}
            className={cn(
              "ml-1 size-6 cursor-pointer rounded-full border border-dashed transition-transform",
              isCustomColor ? "scale-110 border-accent ring-2 ring-accent/40" : "border-muted",
            )}
          >
            <input
              type="color"
              value={color}
              onChange={(event) => changeColor(event.target.value)}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          {STROKE_WIDTHS.map((width) => (
            <button
              key={width}
              type="button"
              title={`선 두께 ${width}`}
              onClick={() => changeStrokeWidth(width)}
              className={cn(
                "grid size-8 place-items-center rounded transition-colors",
                strokeWidth === width ? "bg-surface-2" : "hover:bg-surface-2/60",
              )}
            >
              <span className="rounded-full bg-foreground" style={{ width: width + 2, height: width + 2 }} />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            onClick={() => actionsRef.current?.undo()}
            disabled={!canvasState.canUndo}
            title="되돌리기 (⌘Z)"
            aria-label="되돌리기"
          >
            ↩
          </Button>
          <Button
            variant="secondary"
            onClick={() => actionsRef.current?.redo()}
            disabled={!canvasState.canRedo}
            title="다시 실행 (⇧⌘Z)"
            aria-label="다시 실행"
          >
            ↪
          </Button>
          <Button
            variant="danger"
            onClick={() => actionsRef.current?.deleteSelected()}
            disabled={!canvasState.hasSelection}
            title="선택 삭제 (Delete)"
          >
            ✕ 선택 삭제
          </Button>
          <Button variant="secondary" onClick={() => actionsRef.current?.clear()} disabled={!canvasState.hasShapes}>
            전체 지우기
          </Button>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => stepZoom(-1)}
            disabled={zoomIndex <= 0}
            title="축소 (⌘−)"
            aria-label="축소"
            className="grid size-8 place-items-center rounded text-sm text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom(DEFAULT_ZOOM)}
            title="화면에 맞춤 (⌘0)"
            className="min-w-14 rounded px-1 py-1 text-center text-xs tabular-nums text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => stepZoom(1)}
            disabled={zoomIndex >= ZOOM_LEVELS.length - 1}
            title="확대 (⌘+)"
            aria-label="확대"
            className="grid size-8 place-items-center rounded text-sm text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
          >
            ＋
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            취소
          </Button>
          <Button onClick={handleSave} disabled={!image || saving}>
            {saving ? "저장 중…" : "완료"}
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="mx-auto w-full max-w-5xl">
          {error ? (
            <p className="card px-4 py-10 text-center text-sm text-loss">{error}</p>
          ) : image ? (
            <div className="card p-2">
              <AnnotatorCanvas
                image={image}
                tool={tool}
                color={color}
                strokeWidth={strokeWidth}
                zoom={zoom}
                onStateChange={handleStateChange}
                onToolChange={setTool}
                registerActions={registerActions}
              />
            </div>
          ) : (
            <div className="h-96 rounded-xl bg-surface-2" />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
