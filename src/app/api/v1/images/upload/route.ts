import type { NextRequest } from "next/server";

import { buildObjectKey, getStorage } from "@/lib/storage";
import { getApiUserId } from "@/server/current-user";
import { badRequest, ok, route } from "@/server/http";

/** TRD 4.2 압축 및 포맷 정책 — WebP 우선, 미지원 환경 fallback 으로 JPEG/PNG 허용 */
const ALLOWED = new Map<string, string>([
  ["image/webp", "webp"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * POST /api/v1/images/upload — 어노테이션 완료 이미지 업로드
 * 원본과 벡터 레이어는 보관하지 않고, 클라이언트가 합성해 내보낸 최종 래스터만 저장한다.
 */
export const POST = route(async (request: NextRequest) => {
  await getApiUserId();

  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw badRequest("file 필드에 이미지 파일을 담아 전송하세요.");
  }
  if (file.size === 0) {
    throw badRequest("빈 파일은 업로드할 수 없습니다.");
  }
  if (file.size > MAX_BYTES) {
    throw badRequest(`이미지 용량은 최대 ${MAX_BYTES / 1024 / 1024}MB 까지 허용됩니다.`);
  }

  const extension = ALLOWED.get(file.type);
  if (!extension) {
    throw badRequest("WebP, JPEG, PNG 형식만 업로드할 수 있습니다.");
  }

  const body = Buffer.from(await file.arrayBuffer());
  const storage = getStorage();
  const stored = await storage.put(buildObjectKey(body, extension, new Date()), body, file.type);

  return ok(stored, 201);
});
