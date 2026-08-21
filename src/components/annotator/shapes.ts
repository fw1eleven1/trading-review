export type ToolId = "select" | "pan" | "pen" | "arrow" | "line" | "rect" | "ellipse" | "text";

/**
 * 선택 후 이동·회전·크기 조절로 덧입혀지는 변환.
 * 도형의 원본 좌표(points, x/y 등)는 그대로 두고 이 값만 갱신한다.
 */
export interface ShapeTransform {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export const IDENTITY_TRANSFORM: ShapeTransform = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
};

export interface BaseShape {
  id: string;
  color: string;
  strokeWidth: number;
  transform?: ShapeTransform;
}

export type Shape =
  | (BaseShape & { type: "pen"; points: number[] })
  | (BaseShape & {
      type: "arrow" | "line";
      points: [number, number, number, number];
    })
  | (BaseShape & {
      type: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
    })
  | (BaseShape & {
      type: "ellipse";
      x: number;
      y: number;
      radiusX: number;
      radiusY: number;
    })
  | (BaseShape & {
      type: "text";
      x: number;
      y: number;
      text: string;
      fontSize: number;
    });

export const TOOLS: { id: ToolId; label: string }[] = [
  { id: "select", label: "선택 · 이동" },
  { id: "pan", label: "화면 끌기 (확대 시 이동)" },
  { id: "pen", label: "자유 펜" },
  { id: "arrow", label: "화살표" },
  { id: "line", label: "직선" },
  { id: "rect", label: "사각형" },
  { id: "ellipse", label: "원" },
  { id: "text", label: "텍스트" },
];

export const PALETTE = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ffffff", "#0b0e14"] as const;

export const STROKE_WIDTHS = [2, 3, 5, 8] as const;

/** 편집 화면 표시 배율 단계 — 1 은 편집 영역 폭에 맞춘 상태 */
export const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;
export const DEFAULT_ZOOM = 1;

/** 입력창 최소 폭 — 이보다 좁으면 캐럿이 보이지 않는다. */
export const TEXT_MIN_WIDTH = 48;

/**
 * 캔버스 텍스트와 편집용 input 이 같은 폰트를 쓰도록 body 의 실제 폰트를 재사용한다.
 * Konva 는 CSS 변수를 해석하지 못해 계산된 값이 필요하다.
 */
let cachedFontFamily: string | null = null;
export function textFontFamily(): string {
  if (cachedFontFamily) return cachedFontFamily;
  if (typeof window === "undefined") return "sans-serif";
  cachedFontFamily = getComputedStyle(document.body).fontFamily || "sans-serif";
  return cachedFontFamily;
}

/** TRD 4.2 — 원본 비율 유지, 최대 너비 1920px */
export const MAX_EXPORT_WIDTH = 1920;
/** TRD 4 — canvas.toBlob('image/webp', quality=0.85) */
export const EXPORT_QUALITY = 0.85;

let counter = 0;
export function nextShapeId(): string {
  counter += 1;
  return `shape-${counter}-${Math.random().toString(36).slice(2, 8)}`;
}
