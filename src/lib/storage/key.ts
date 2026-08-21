import { createHash } from "node:crypto";

/** 내용 해시 기반 키 — 같은 이미지를 두 번 올려도 중복 저장되지 않는다. */
export function buildObjectKey(body: Buffer, extension: string, at: Date): string {
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 32);
  const yyyy = at.getUTCFullYear();
  const mm = String(at.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}/${mm}/${hash}.${extension}`;
}
