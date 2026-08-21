import type { ReactNode } from "react";

import type { ToolId } from "@/components/annotator/shapes";

/** 커서 화살표는 마땅한 유니코드 글리프가 없어 SVG 로 그린다. (lucide MousePointer2, ISC) */
function CursorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden>
      <path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z" />
    </svg>
  );
}

/** 화면을 끌어 옮기는 손 도구. (lucide Hand, ISC) */
function HandIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
      <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </svg>
  );
}

export const TOOL_ICONS: Record<ToolId, ReactNode> = {
  select: <CursorIcon />,
  pan: <HandIcon />,
  pen: "✎",
  arrow: "↗",
  line: "／",
  rect: "▭",
  ellipse: "◯",
  text: "T",
};
