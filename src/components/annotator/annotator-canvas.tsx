"use client";

import type Konva from "konva";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Arrow,
  Circle,
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";

import type { Shape, ShapeTransform, ToolId } from "@/components/annotator/shapes";
import {
  EXPORT_QUALITY,
  IDENTITY_TRANSFORM,
  MAX_EXPORT_WIDTH,
  nextShapeId,
  TEXT_MIN_WIDTH,
  textFontFamily,
} from "@/components/annotator/shapes";
import { useAnnotator } from "@/components/annotator/use-annotator";
import { cn } from "@/lib/cn";

export interface AnnotatorCanvasHandle {
  export: () => Promise<Blob>;
}

export interface CanvasState {
  canUndo: boolean;
  canRedo: boolean;
  hasShapes: boolean;
  hasSelection: boolean;
}

interface Props {
  image: HTMLImageElement;
  tool: ToolId;
  color: string;
  strokeWidth: number;
  /** 표시 배율. 1 이면 편집 영역 폭에 맞춘 크기 (도형 좌표계에는 영향을 주지 않는다) */
  zoom: number;
  onStateChange: (state: CanvasState) => void;
  /** 도형을 하나 그리고 나면 곧바로 선택 도구로 돌아간다. */
  onToolChange: (tool: ToolId) => void;
  registerActions: (actions: {
    undo: () => void;
    redo: () => void;
    clear: () => void;
    deleteSelected: () => void;
    applyColor: (color: string) => void;
    applyStrokeWidth: (strokeWidth: number) => void;
    exportBlob: () => Promise<Blob>;
  }) => void;
}

interface TextDraft {
  x: number;
  y: number;
  value: string;
}

/** 얇은 선도 손쉽게 집을 수 있도록 히트 영역을 넓힌다. */
const MIN_HIT_WIDTH = 14;

/**
 * 회전 핸들 위에서 쓸 마우스 커서. CSS 에 회전 커서가 없어 SVG 를 직접 그린다.
 * 어두운 배경에서도 보이도록 굵은 외곽선 위에 흰 선을 겹친다. (lucide RotateCw, ISC)
 */
/** 직선·화살표의 끝점 핸들 */
const ENDPOINT_RADIUS = 6;
const ENDPOINT_NAME = "endpoint";

/** 끝점만 조절하는 도형 — Transformer 대신 핸들 두 개를 붙인다. */
function hasEndpoints(shape: Shape): shape is Shape & { type: "line" | "arrow" } {
  return shape.type === "line" || shape.type === "arrow";
}

function setCursor(event: Konva.KonvaEventObject<MouseEvent>, value: string) {
  const container = event.target.getStage()?.container();
  if (container) container.style.cursor = value;
}

const ROTATE_CURSOR_PATHS = '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>';
const ROTATE_CURSOR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
  `<g fill="none" stroke="#0b0e14" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${ROTATE_CURSOR_PATHS}</g>` +
  `<g fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ROTATE_CURSOR_PATHS}</g>` +
  "</svg>";
const ROTATE_CURSOR = `url("data:image/svg+xml;utf8,${encodeURIComponent(ROTATE_CURSOR_SVG)}") 12 12, crosshair`;

function renderShapeNode(shape: Shape, interactive: boolean, zoom: number) {
  const common = {
    stroke: shape.color,
    // strokeScaleEnabled: false 는 배율을 통째로 무시하므로, 확대 배율만 직접 곱해 준다.
    // 도형 자체의 크기 조절(Transformer)에는 여전히 영향받지 않는다.
    strokeWidth: shape.strokeWidth * zoom,
    lineCap: "round" as const,
    lineJoin: "round" as const,
    // 크기를 조절해도 선 두께는 그린 그대로 유지한다.
    strokeScaleEnabled: false,
    listening: interactive,
    hitStrokeWidth: interactive ? Math.max(shape.strokeWidth, MIN_HIT_WIDTH / zoom) : 0,
  };

  switch (shape.type) {
    case "pen":
      return <Line {...common} points={shape.points} tension={0.35} bezier />;
    case "line":
      return <Line {...common} points={shape.points} />;
    case "arrow": {
      // 화살촉은 fill 이라 stroke 와 달리 배율을 그대로 받는다. 선 두께와 어긋나지 않게 역보정한다.
      const { scaleX, scaleY } = shape.transform ?? IDENTITY_TRANSFORM;
      const inverseScale = 2 / Math.max(0.05, Math.abs(scaleX) + Math.abs(scaleY));
      const pointerSize = Math.max(8, shape.strokeWidth * 3) * inverseScale;
      return (
        <Arrow
          {...common}
          points={shape.points}
          fill={shape.color}
          pointerLength={pointerSize}
          pointerWidth={pointerSize}
        />
      );
    }
    case "rect":
      return <Rect {...common} x={shape.x} y={shape.y} width={shape.width} height={shape.height} />;
    case "ellipse":
      return <Ellipse {...common} x={shape.x} y={shape.y} radiusX={shape.radiusX} radiusY={shape.radiusY} />;
    case "text":
      return (
        <Text
          x={shape.x}
          y={shape.y}
          text={shape.text}
          fill={shape.color}
          fontSize={shape.fontSize}
          fontFamily={textFontFamily()}
          fontStyle="bold"
          listening={interactive}
        />
      );
    default:
      return null;
  }
}

interface ShapeItemProps {
  shape: Shape;
  interactive: boolean;
  zoom: number;
  selected: boolean;
  defaultCursor: string;
  onSelect: (id: string) => void;
  onTransform: (id: string, transform: ShapeTransform) => void;
  onEndpointDragStart: () => void;
  onEndpointDrag: (id: string, points: [number, number, number, number]) => void;
}

/**
 * 도형 하나를 Group 으로 감싼다.
 * 이동·회전·크기 조절은 Group 의 변환으로만 표현하므로 도형의 원본 좌표는 보존된다.
 * 직선·화살표만 예외로, 끝점 핸들이 points 를 직접 고쳐 길이와 각도를 바꾼다.
 */
function ShapeItem({
  shape,
  interactive,
  zoom,
  selected,
  defaultCursor,
  onSelect,
  onTransform,
  onEndpointDragStart,
  onEndpointDrag,
}: ShapeItemProps) {
  const transform = shape.transform ?? IDENTITY_TRANSFORM;
  const endpoints = interactive && selected && hasEndpoints(shape) ? shape.points : null;

  const readTransform = (node: Konva.Node): ShapeTransform => ({
    x: node.x(),
    y: node.y(),
    rotation: node.rotation(),
    scaleX: node.scaleX(),
    scaleY: node.scaleY(),
  });

  return (
    <Group
      id={shape.id}
      x={transform.x}
      y={transform.y}
      rotation={transform.rotation}
      scaleX={transform.scaleX}
      scaleY={transform.scaleY}
      listening={interactive}
      draggable={interactive}
      onMouseDown={() => onSelect(shape.id)}
      onTouchStart={() => onSelect(shape.id)}
      onMouseEnter={(event) => {
        if (selected) setCursor(event, "grab");
      }}
      onMouseLeave={(event) => setCursor(event, defaultCursor)}
      onDragEnd={(event) => {
        // 끝점 핸들의 dragend 도 여기까지 버블링된다.
        // 그대로 받으면 핸들 좌표가 Group 의 위치로 저장되어 도형이 통째로 튄다.
        if (event.target !== event.currentTarget) return;
        onTransform(shape.id, readTransform(event.target));
      }}
      onTransformEnd={(event) => onTransform(shape.id, readTransform(event.target))}
    >
      {renderShapeNode(shape, interactive, zoom)}

      {endpoints
        ? ([0, 1] as const).map((index) => (
            <Circle
              key={index}
              name={ENDPOINT_NAME}
              x={endpoints[index * 2]}
              y={endpoints[index * 2 + 1]}
              // 핸들은 확대해도 화면상 크기가 일정해야 다루기 쉽다.
              radius={ENDPOINT_RADIUS / zoom}
              hitStrokeWidth={(ENDPOINT_RADIUS * 2) / zoom}
              fill="#0b0e14"
              stroke="#22d3ee"
              strokeWidth={2}
              strokeScaleEnabled={false}
              draggable
              onMouseEnter={(event) => {
                // Group 의 grab 커서로 덮이지 않게 여기서 버블을 끊는다.
                event.cancelBubble = true;
                setCursor(event, "pointer");
              }}
              onMouseLeave={(event) => {
                event.cancelBubble = true;
                setCursor(event, defaultCursor);
              }}
              onDragStart={onEndpointDragStart}
              onDragMove={(event) => {
                const next: [number, number, number, number] = [...endpoints];
                next[index * 2] = event.target.x();
                next[index * 2 + 1] = event.target.y();
                onEndpointDrag(shape.id, next);
              }}
            />
          ))
        : null}
    </Group>
  );
}

export function AnnotatorCanvas({
  image,
  tool,
  color,
  strokeWidth,
  zoom,
  onStateChange,
  onToolChange,
  registerActions,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  /** 화면 끌기 시작 시점의 포인터 위치와 스크롤 위치 */
  const panOriginRef = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);

  /** 편집 영역 폭 = 배율 1 일 때의 스테이지 폭. 도형 좌표는 모두 이 좌표계 위에 있다. */
  const [baseWidth, setBaseWidth] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  // setState 업데이터 안에서 다른 setState 를 호출하지 않도록 최신 값을 ref 로 유지한다.
  const textDraftRef = useRef<TextDraft | null>(null);
  /** 아직 포커스를 받지 못한 입력창의 blur 는 무시한다. */
  const textFocusedRef = useRef(false);
  /** 입력창을 실제 글자 폭에 맞춰 늘리기 위한 숨은 측정용 노드 */
  const measureRef = useRef<HTMLSpanElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  const updateTextDraft = (next: TextDraft | null) => {
    textDraftRef.current = next;
    if (!next) textFocusedRef.current = false;
    setTextDraft(next);
  };

  const annotator = useAnnotator();
  const {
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
  } = annotator;

  const isSelectMode = tool === "select";
  /** 확대한 이미지를 끌어서 볼 수 있는 손 도구 */
  const isPanMode = tool === "pan";
  const [panning, setPanning] = useState(false);

  const ratio = image.naturalHeight / image.naturalWidth;
  const baseHeight = baseWidth * ratio;
  const scale = baseWidth > 0 ? baseWidth / image.naturalWidth : 1;
  /** 화면에 실제로 차지하는 크기. 좌표계는 그대로 두고 Stage 배율만 키운다. */
  const displayWidth = Math.round(baseWidth * zoom);
  const displayHeight = Math.round(baseHeight * zoom);
  /** 화면 배율과 무관하게 텍스트 실제 크기를 일정하게 유지 */
  const fontSize = Math.max(12, Math.round(image.naturalWidth / 45)) * scale;
  /** 텍스트 입력창은 HTML 요소라 스테이지 배율을 직접 반영해야 한다. */
  const displayFontSize = fontSize * zoom;

  useLayoutEffect(() => {
    const node = measureRef.current;
    setMeasuredWidth(node ? node.getBoundingClientRect().width : 0);
  }, [textDraft?.value, displayFontSize]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBaseWidth(entry.contentRect.width));
    observer.observe(element);
    setBaseWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  // 배율이 바뀌어도 보고 있던 지점이 화면 중앙에 남도록 스크롤 위치를 함께 옮긴다.
  const previousZoomRef = useRef(zoom);
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const previous = previousZoomRef.current;
    previousZoomRef.current = zoom;
    if (!viewport || previous === zoom) return;

    const factor = zoom / previous;
    viewport.scrollLeft = (viewport.scrollLeft + viewport.clientWidth / 2) * factor - viewport.clientWidth / 2;
    viewport.scrollTop = (viewport.scrollTop + viewport.clientHeight / 2) * factor - viewport.clientHeight / 2;
  }, [zoom]);

  const cursor = isPanMode
    ? panning
      ? "grabbing"
      : "grab"
    : isSelectMode
      ? "default"
      : tool === "text"
        ? "text"
        : "crosshair";

  /**
   * 손 도구의 화면 끌기.
   * Konva 이벤트 대신 뷰포트의 포인터 이벤트를 쓰므로 도형 위에서 시작해도 그대로 끌린다.
   */
  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const viewport = viewportRef.current;
    if (!isPanMode || !viewport) return;
    event.preventDefault();
    viewport.setPointerCapture(event.pointerId);
    panOriginRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: viewport.scrollLeft,
      top: viewport.scrollTop,
    };
    setPanning(true);
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = panOriginRef.current;
    const viewport = viewportRef.current;
    if (!origin || !viewport || origin.pointerId !== event.pointerId) return;
    viewport.scrollLeft = origin.left - (event.clientX - origin.x);
    viewport.scrollTop = origin.top - (event.clientY - origin.y);
  };

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = panOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    viewportRef.current?.releasePointerCapture(event.pointerId);
    panOriginRef.current = null;
    setPanning(false);
  };

  /**
   * 실제로 유효한 선택. 그리기 도구로 바뀌었거나 선택한 도형이 사라진(삭제·undo) 경우를
   * effect 로 뒤늦게 정리하지 않고 렌더 시점에 걸러낸다.
   */
  const activeShape = isSelectMode && selectedId ? (shapes.find((shape) => shape.id === selectedId) ?? null) : null;
  const activeId = activeShape?.id ?? null;
  /** 직선·화살표는 끝점 핸들로 편집하므로 Transformer 를 붙이지 않는다. */
  const usesTransformer = activeShape !== null && !hasEndpoints(activeShape);

  // Transformer 를 선택된 Group 에 붙인다. shapes 가 바뀌면 노드가 새로 마운트될 수 있어 함께 의존한다.
  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node = usesTransformer && activeId ? (stageRef.current?.findOne(`#${activeId}`) ?? null) : null;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [activeId, usesTransformer, shapes, baseWidth, zoom]);

  /**
   * 선택 영역(Transformer 의 back) 위에서는 잡아 옮길 수 있다는 뜻으로 grab 커서를 쓴다.
   * Stage 의 style 은 React 가 관리하므로, 벗어날 때는 현재 도구의 기본 커서로 되돌린다.
   */
  useEffect(() => {
    const back = transformerRef.current?.findOne<Konva.Rect>(".back");
    const container = stageRef.current?.container();
    if (!back || !container) return;

    const set = (value: string) => {
      container.style.cursor = value;
    };
    const onEnter = () => set("grab");
    const onLeave = () => set(cursor);
    const onDown = () => set("grabbing");
    const onUp = () => set("grab");
    // 영역 밖에서 버튼을 놓아도 grabbing 이 남지 않도록.
    const onWindowUp = () => {
      if (container.style.cursor === "grabbing") set("grab");
    };

    back.on("mouseenter", onEnter);
    back.on("mouseleave", onLeave);
    back.on("mousedown", onDown);
    back.on("mouseup", onUp);
    window.addEventListener("mouseup", onWindowUp);

    return () => {
      back.off("mouseenter", onEnter);
      back.off("mouseleave", onLeave);
      back.off("mousedown", onDown);
      back.off("mouseup", onUp);
      window.removeEventListener("mouseup", onWindowUp);
    };
  }, [cursor, baseWidth, zoom]);

  useEffect(() => {
    onStateChange({
      canUndo,
      canRedo,
      hasShapes: shapes.length > 0,
      hasSelection: activeId !== null,
    });
  }, [canUndo, canRedo, shapes.length, activeId, onStateChange]);

  const applyColor = useCallback(
    (next: string) => {
      if (activeId) setShapeColor(activeId, next);
    },
    [activeId, setShapeColor],
  );

  const applyStrokeWidth = useCallback(
    (next: number) => {
      if (activeId) setShapeStrokeWidth(activeId, next);
    },
    [activeId, setShapeStrokeWidth],
  );

  const deleteSelected = useCallback(() => {
    if (!activeId) return;
    remove(activeId);
    setSelectedId(null);
  }, [activeId, remove]);

  useEffect(() => {
    if (!activeId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      if (event.key === "Escape") {
        setSelectedId(null);
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeId, deleteSelected]);

  const exportBlob = useCallback(async (): Promise<Blob> => {
    const stage = stageRef.current;
    if (!stage) throw new Error("캔버스가 준비되지 않았습니다.");

    // 선택 핸들은 결과물에 남으면 안 된다.
    const transformer = transformerRef.current;
    const endpointHandles = stage.find(`.${ENDPOINT_NAME}`);
    transformer?.visible(false);
    endpointHandles.forEach((handle) => handle.visible(false));

    try {
      // TRD 4.2 — 원본 비율 유지, 최대 너비 1920px 로 리사이징
      const targetWidth = Math.min(image.naturalWidth, MAX_EXPORT_WIDTH);
      const pixelRatio = stage.width() > 0 ? targetWidth / stage.width() : 1;
      const canvas = stage.toCanvas({ pixelRatio });

      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("이미지를 내보내지 못했습니다."));
          },
          "image/webp",
          EXPORT_QUALITY,
        );
      });
    } finally {
      transformer?.visible(true);
      endpointHandles.forEach((handle) => handle.visible(true));
      transformer?.getLayer()?.batchDraw();
    }
  }, [image.naturalWidth]);

  useEffect(() => {
    registerActions({
      undo,
      redo,
      clear,
      deleteSelected,
      applyColor,
      applyStrokeWidth,
      exportBlob,
    });
  }, [registerActions, undo, redo, clear, deleteSelected, applyColor, applyStrokeWidth, exportBlob]);

  /** 스테이지 배율을 되돌린 좌표 — 도형은 항상 배율 1 기준으로 저장한다. */
  const pointerPosition = () => {
    const stage = stageRef.current;
    return stage?.getRelativePointerPosition() ?? null;
  };

  const handlePointerDown = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    // 화면 끌기는 뷰포트 쪽에서 처리한다.
    if (isPanMode) return;
    if (isSelectMode) {
      // 도형 위에서 눌렀다면 ShapeItem 이 이미 선택을 처리했다. 빈 곳이면 해제한다.
      if (event.target === event.target.getStage()) setSelectedId(null);
      return;
    }

    const point = pointerPosition();
    if (!point) return;

    // 텍스트는 click 핸들러에서 처리한다 (아래 handleStageClick 주석 참고).
    if (tool === "text") return;

    originRef.current = point;
    setDraft(startDraft(tool, point, color, strokeWidth));
  };

  /**
   * 텍스트 입력창은 클릭이 끝난 뒤에 띄운다.
   * mousedown 시점에 띄우면 이어지는 mouseup 이 캔버스로 포커스를 옮겨
   * 입력창이 blur 되면서 즉시 닫혀 버린다.
   */
  const handleStageClick = () => {
    if (tool !== "text") return;
    const point = pointerPosition();
    if (!point) return;
    // 여기서는 이어서 다음 텍스트를 입력하려는 것이므로 선택 모드로 넘어가지 않는다.
    commitTextDraft(false);
    // 캔버스 오른쪽 끝을 클릭해도 입력창이 밖으로 밀려 잘리지 않도록 시작점을 제한한다.
    const maxX = Math.max(0, baseWidth - TEXT_MIN_WIDTH / zoom);
    updateTextDraft({ x: Math.min(point.x, maxX), y: point.y, value: "" });
  };

  const handlePointerMove = () => {
    const origin = originRef.current;
    if (!origin || !draft) return;
    const point = pointerPosition();
    if (!point) return;
    setDraft(extendDraft(draft, origin, point));
  };

  const handlePointerUp = () => {
    if (draft) {
      const isDegenerate =
        (draft.type === "rect" && draft.width < 2 && draft.height < 2) ||
        (draft.type === "ellipse" && draft.radiusX < 2 && draft.radiusY < 2) ||
        ((draft.type === "line" || draft.type === "arrow") &&
          Math.hypot(draft.points[2] - draft.points[0], draft.points[3] - draft.points[1]) < 3);

      if (!isDegenerate) {
        commit(draft);
        // 펜은 여러 획을 이어 그리는 경우가 많아 도구를 유지한다.
        if (draft.type !== "pen") selectAfterCommit(draft.id);
      }
      setDraft(null);
    }
    originRef.current = null;
  };

  /** 방금 그린 도형을 바로 손볼 수 있도록 선택 도구로 전환하고 선택 상태로 만든다. */
  function selectAfterCommit(id: string) {
    setSelectedId(id);
    onToolChange("select");
  }

  function commitTextDraft(selectAfter = true) {
    const current = textDraftRef.current;
    if (!current) return;
    updateTextDraft(null);
    if (!current.value.trim()) return;

    const id = nextShapeId();
    commit({
      id,
      type: "text",
      // Konva Text 는 좌상단 기준이라 클릭 지점이 글자 중앙에 오도록 보정한다.
      x: current.x,
      y: current.y - fontSize / 2,
      text: current.value,
      color,
      strokeWidth,
      fontSize,
    });
    if (selectAfter) selectAfterCommit(id);
  }

  // 글자 폭 + 캐럿 여유. 캔버스 오른쪽 경계를 넘지 않는다.
  const textInputWidth = textDraft
    ? Math.min(
        Math.max(TEXT_MIN_WIDTH, displayWidth - textDraft.x * zoom - 2),
        Math.max(TEXT_MIN_WIDTH, measuredWidth + Math.max(8, displayFontSize * 0.6)),
      )
    : 0;

  return (
    // 바깥 div 는 배율과 무관하게 편집 영역 폭을 재고, 안쪽 뷰포트가 확대된 캔버스를 스크롤한다.
    <div ref={containerRef} className="w-full select-none">
      <div
        ref={viewportRef}
        onPointerDown={startPan}
        onPointerMove={movePan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        className={cn("max-h-[calc(100vh-15rem)] overflow-auto", isPanMode && "touch-none")}
        style={{ cursor: isPanMode ? cursor : undefined }}
      >
        {baseWidth > 0 ? (
          // 텍스트 입력창이 스테이지와 같은 원점을 쓰도록 크기가 같은 래퍼 안에 함께 둔다.
          <div className="relative mx-auto" style={{ width: displayWidth, height: displayHeight }}>
            <Stage
              ref={stageRef}
              width={displayWidth}
              height={displayHeight}
              scaleX={zoom}
              scaleY={zoom}
              onMouseDown={handlePointerDown}
              onMouseMove={handlePointerMove}
              onMouseUp={handlePointerUp}
              onClick={handleStageClick}
              onTap={handleStageClick}
              onMouseLeave={handlePointerUp}
              onTouchStart={handlePointerDown}
              onTouchMove={handlePointerMove}
              onTouchEnd={handlePointerUp}
              style={{ cursor, touchAction: "none" }}
            >
              <Layer listening={false}>
                <KonvaImage image={image} width={baseWidth} height={baseHeight} />
              </Layer>
              <Layer>
                {shapes.map((shape) => (
                  <ShapeItem
                    key={shape.id}
                    shape={shape}
                    interactive={isSelectMode}
                    zoom={zoom}
                    selected={shape.id === activeId}
                    defaultCursor={cursor}
                    onSelect={setSelectedId}
                    onTransform={setTransform}
                    onEndpointDragStart={pushHistory}
                    onEndpointDrag={setPointsLive}
                  />
                ))}
                {draft ? renderShapeNode(draft, false, zoom) : null}
                <Transformer
                  ref={transformerRef}
                  rotateEnabled
                  keepRatio={false}
                  shouldOverdrawWholeArea
                  ignoreStroke
                  // Transformer 는 getAbsoluteTransform 을 자기 변환으로만 재정의해 스테이지 배율을 받지 않는다.
                  // 핸들과 테두리는 이미 화면 픽셀 단위라 배율을 곱하거나 나누면 안 된다.
                  padding={4}
                  anchorSize={9}
                  anchorCornerRadius={2}
                  anchorFill="#0b0e14"
                  anchorStroke="#22d3ee"
                  borderStroke="#22d3ee"
                  borderDash={[4, 4]}
                  rotateAnchorOffset={22}
                  rotateAnchorCursor={ROTATE_CURSOR}
                  // 뒤집히거나 사라질 만큼 작아지는 것을 막는다.
                  boundBoxFunc={(oldBox, newBox) =>
                    Math.abs(newBox.width) < 8 || Math.abs(newBox.height) < 8 ? oldBox : newBox
                  }
                />
              </Layer>
            </Stage>

            {textDraft ? (
              <>
                <span
                  ref={measureRef}
                  aria-hidden
                  className="pointer-events-none invisible absolute left-0 top-0 whitespace-pre"
                  style={{
                    fontSize: displayFontSize,
                    fontFamily: textFontFamily(),
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  {textDraft.value}
                </span>
                {/* 패딩/보더 없이 lineHeight 1 로 두어야 입력 중 글자가 확정 후 위치와 정확히 겹친다. */}
                <input
                  autoFocus
                  value={textDraft.value}
                  onChange={(event) => updateTextDraft({ ...textDraft, value: event.target.value })}
                  onFocus={() => {
                    textFocusedRef.current = true;
                  }}
                  onBlur={() => {
                    if (textFocusedRef.current) commitTextDraft();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitTextDraft();
                    }
                    if (event.key === "Escape") {
                      // 모달 등 상위 핸들러까지 Esc 가 올라가지 않도록 여기서 끊는다.
                      event.stopPropagation();
                      updateTextDraft(null);
                    }
                  }}
                  className="absolute z-10 border-0 bg-background/70 p-0 outline-dashed outline-1 outline-accent"
                  style={{
                    left: textDraft.x * zoom,
                    top: (textDraft.y - fontSize / 2) * zoom,
                    width: textInputWidth,
                    color,
                    fontSize: displayFontSize,
                    fontFamily: textFontFamily(),
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                />
                <span
                  className="pointer-events-none absolute z-10 whitespace-nowrap rounded bg-surface px-1 py-0.5 text-[10px] text-muted"
                  style={{
                    left: textDraft.x * zoom,
                    top: (textDraft.y + fontSize / 2) * zoom + 6,
                  }}
                >
                  Enter 확정 · Esc 취소
                </span>
              </>
            ) : null}
          </div>
        ) : (
          <div className="h-64 rounded bg-surface-2" />
        )}
      </div>
    </div>
  );
}
