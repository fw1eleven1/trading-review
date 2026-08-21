import { NextResponse, type NextRequest } from "next/server";

import { getStorage } from "@/lib/storage";
import { getApiUserId } from "@/server/current-user";
import { notFound, route } from "@/server/http";

type Context = { params: Promise<{ key: string[] }> };

/** GET /api/v1/images/{key} — 로컬 스토리지 오브젝트 스트리밍 */
export const GET = route(async (_request: NextRequest, { params }: Context) => {
  await getApiUserId();
  const { key } = await params;

  // 상위 경로 탈출 시도는 존재하지 않는 리소스로 취급한다.
  if (key.some((segment) => segment === "." || segment === ".." || segment.includes("/") || segment === "")) {
    throw notFound("이미지를 찾을 수 없습니다.");
  }

  const object = await getStorage()
    .get(key.join("/"))
    .catch(() => null);
  if (!object) throw notFound("이미지를 찾을 수 없습니다.");

  return new NextResponse(new Uint8Array(object.body), {
    headers: {
      "Content-Type": object.contentType,
      "Content-Length": String(object.body.byteLength),
      // 키가 내용 해시라 불변이므로 장기 캐시 가능. 로그인 사용자에게만 주므로 private.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
});
