"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { nextShapeId, type Shape, type ShapeTransform, type ToolId } from "@/components/annotator/shapes";

interface DraftPoint {
  x: number;
  y: number;
}

interface HistoryState {
  past: Shape[][];
  present: Shape[];
  future: Shape[][];
}

const INITIAL: HistoryState = { past: [], present: [], future: [] };

/**
 * 어노테이션 상태 + 스냅샷 기반 Undo/Redo.
 * 추가·삭제·변형 모두 같은 경로(apply)를 지나므로 어떤 편집이든 되돌릴 수 있다.
 */
export function useAnnotator() {
  const [history, setHistory] = useState<HistoryState>(INITIAL);
  const [draft, setDraft] = useState<Shape | null>(null);
  /** 직전 편집이 이 도형의 색 변경이었는지. 팔레트를 연달아 누를 때 히스토리가 쌓이지 않게 한다. */
  const lastColorTargetRef = useRef<string | null>(null);

  const shapes = history.present;

  /** next 가 이전 배열을 그대로 돌려주면 히스토리를 쌓지 않는다. */
  const apply = useCallback((next: (prev: Shape[]) => Shape[]) => {
    lastColorTargetRef.current = null;
    setHistory((state) => {
      const present = next(state.present);
      if (present === state.present) return state;
      return { past: [...state.past, state.present], present, future: [] };
    });
  }, []);

  const commit = useCallback(
    (shape: Shape) => {
      apply((prev) => [...prev, shape]);
    },
    [apply],
  );

  const setTransform = useCallback(
    (id: string, transform: ShapeTransform) => {
      apply((prev) => prev.map((shape) => (shape.id === id ? { ...shape, transform } : shape)));
    },
    [apply],
  );

  /**
   * 드래그처럼 여러 프레임에 걸친 편집용.
   * 시작할 때 pushHistory 로 되돌릴 지점을 한 번 남기고, 이후에는 setPointsLive 로 히스토리 없이 갱신한다.
   */
  const pushHistory = useCallback(() => {
    lastColorTargetRef.current = null;
    setHistory((state) => ({ past: [...state.past, state.present], present: state.present, future: [] }));
  }, []);

  const setShapeStrokeWidth = useCallback(
    (id: string, strokeWidth: number) => {
      apply((prev) =>
        prev.some((shape) => shape.id === id && shape.strokeWidth !== strokeWidth)
          ? prev.map((shape) => (shape.id === id ? { ...shape, strokeWidth } : shape))
          : prev,
      );
    },
    [apply],
  );

  /** 선택된 도형의 색을 바꾼다. 같은 도형을 연달아 칠하면 하나의 되돌리기 단위로 묶인다. */
  const setShapeColor = useCallback((id: string, color: string) => {
    const coalesce = lastColorTargetRef.current === id;
    lastColorTargetRef.current = id;
    setHistory((state) => {
      const target = state.present.find((shape) => shape.id === id);
      if (!target || target.color === color) return state;
      const present = state.present.map((shape) => (shape.id === id ? { ...shape, color } : shape));
      return coalesce ? { ...state, present } : { past: [...state.past, state.present], present, future: [] };
    });
  }, []);

  const setPointsLive = useCallback((id: string, points: [number, number, number, number]) => {
    setHistory((state) => ({
      ...state,
      present: state.present.map((shape) =>
        shape.id === id && (shape.type === "line" || shape.type === "arrow") ? { ...shape, points } : shape,
      ),
    }));
  }, []);

  const remove = useCallback(
    (id: string) => {
      apply((prev) => (prev.some((shape) => shape.id === id) ? prev.filter((shape) => shape.id !== id) : prev));
    },
    [apply],
  );

  const clear = useCallback(() => {
    apply((prev) => (prev.length > 0 ? [] : prev));
  }, [apply]);

  const undo = useCallback(() => {
    lastColorTargetRef.current = null;
    setHistory((state) => {
      if (state.past.length === 0) return state;
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastColorTargetRef.current = null;
    setHistory((state) => {
      if (state.future.length === 0) return state;
      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
      };
    });
  }, []);

  const startDraft = useCallback(
    (tool: ToolId, point: DraftPoint, color: string, strokeWidth: number): Shape | null => {
      const base = { id: nextShapeId(), color, strokeWidth };
      switch (tool) {
        case "pen":
          return { ...base, type: "pen", points: [point.x, point.y] };
        case "arrow":
        case "line":
          return { ...base, type: tool, points: [point.x, point.y, point.x, point.y] };
        case "rect":
          return { ...base, type: "rect", x: point.x, y: point.y, width: 0, height: 0 };
        case "ellipse":
          return { ...base, type: "ellipse", x: point.x, y: point.y, radiusX: 0, radiusY: 0 };
        default:
          return null;
      }
    },
    [],
  );

  const extendDraft = useCallback((current: Shape, origin: DraftPoint, point: DraftPoint): Shape => {
    switch (current.type) {
      case "pen":
        return { ...current, points: [...current.points, point.x, point.y] };
      case "arrow":
      case "line":
        return { ...current, points: [origin.x, origin.y, point.x, point.y] };
      case "rect":
        return {
          ...current,
          x: Math.min(origin.x, point.x),
          y: Math.min(origin.y, point.y),
          width: Math.abs(point.x - origin.x),
          height: Math.abs(point.y - origin.y),
        };
      case "ellipse":
        return {
          ...current,
          x: (origin.x + point.x) / 2,
          y: (origin.y + point.y) / 2,
          radiusX: Math.abs(point.x - origin.x) / 2,
          radiusY: Math.abs(point.y - origin.y) / 2,
        };
      default:
        return current;
    }
  }, []);

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  return useMemo(
    () => ({
      shapes,
      draft,
      setDraft,
      commit,
      setTransform,
      setShapeColor,
      setShapeStrokeWidth,
      pushHistory,
      setPointsLive,
      remove,
      undo,
      redo,
      clear,
      canUndo,
      canRedo,
      startDraft,
      extendDraft,
    }),
    [
      shapes,
      draft,
      commit,
      setTransform,
      setShapeColor,
      setShapeStrokeWidth,
      pushHistory,
      setPointsLive,
      remove,
      undo,
      redo,
      clear,
      canUndo,
      canRedo,
      startDraft,
      extendDraft,
    ],
  );
}
