import type { NextRequest } from "next/server";

import { shareOptionsSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { revokeShareLink, upsertShareLink } from "@/server/share";

type Context = { params: Promise<{ id: string }> };

/** POST /api/v1/positions/{id}/share — 공유 링크 생성 또는 옵션 변경 */
export const POST = route(async (request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  const body = shareOptionsSchema.parse(await request.json());
  return ok(await upsertShareLink(userId, id, body.hideAmount));
});

/** DELETE /api/v1/positions/{id}/share — 공유 중지 */
export const DELETE = route(async (_request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  await revokeShareLink(userId, id);
  return ok({ ok: true });
});
