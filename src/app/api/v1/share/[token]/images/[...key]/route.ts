import { NextResponse, type NextRequest } from "next/server";

import { getStorage } from "@/lib/storage";
import { notFound, route } from "@/server/http";
import { isSharedImageKey } from "@/server/share";

type Context = { params: Promise<{ token: string; key: string[] }> };

/**
 * GET /api/v1/share/{token}/images/{key} — 공유 화면용 이미지 스트리밍
 *
 * `/api/v1/images/{key}` 와 달리 세션이 아니라 공유 토큰으로 접근을 허용한다.
 * 토큰이 가리키는 기록이 실제로 참조하는 키만 통과시켜, 토큰 하나가 스토리지 전체를 열지 않게 한다.
 */
export const GET = route(async (_request: NextRequest, { params }: Context) => {
  const { token, key } = await params;

  if (key.some((segment) => segment === "." || segment === ".." || segment.includes("/") || segment === "")) {
    throw notFound("이미지를 찾을 수 없습니다.");
  }

  const objectKey = key.join("/");
  if (!(await isSharedImageKey(token, objectKey))) throw notFound("이미지를 찾을 수 없습니다.");

  const object = await getStorage()
    .get(objectKey)
    .catch(() => null);
  if (!object) throw notFound("이미지를 찾을 수 없습니다.");

  return new NextResponse(new Uint8Array(object.body), {
    headers: {
      "Content-Type": object.contentType,
      "Content-Length": String(object.body.byteLength),
      // 키가 내용 해시라 불변이다. 공유가 끊기면 이 경로 자체가 404 가 되므로 공용 캐시에 두지 않는다.
      "Cache-Control": "private, max-age=3600",
    },
  });
});
