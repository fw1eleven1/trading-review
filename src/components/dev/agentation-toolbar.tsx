"use client";

import dynamic from "next/dynamic";

/**
 * Agentation — 화면의 요소를 클릭해 메모를 남기고, 셀렉터·DOM 경로가 포함된
 * 마크다운을 뽑아 코딩 에이전트에 전달하는 개발용 도구.
 *
 * devDependency 이므로 프로덕션 번들에 절대 포함되면 안 된다.
 * `process.env.NODE_ENV` 는 빌드 시 리터럴로 치환되므로, 프로덕션 빌드에서는
 * 아래 삼항식이 상수 접힘되면서 동적 import 자체가 dead code 로 제거된다.
 * (agentation 이 설치되지 않은 환경에서도 `next build` 가 성공해야 한다.)
 */
const Toolbar =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("agentation").then((mod) => ({ default: mod.Agentation })), { ssr: false })
    : null;

export function AgentationToolbar() {
  if (!Toolbar) return null;
  return <Toolbar />;
}
