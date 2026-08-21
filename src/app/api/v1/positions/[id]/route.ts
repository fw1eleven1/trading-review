import type { NextRequest } from "next/server";

import { updatePositionSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { deletePosition, getPosition, updatePosition } from "@/server/positions";

type Context = { params: Promise<{ id: string }> };

/** GET /api/v1/positions/{id} */
export const GET = route(async (_request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  return ok(await getPosition(userId, id));
});

/** PATCH /api/v1/positions/{id} — 진입/종료 내역 수정 */
export const PATCH = route(async (request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  const body = updatePositionSchema.parse(await request.json());
  return ok(await updatePosition(userId, id, body));
});

/** DELETE /api/v1/positions/{id} */
export const DELETE = route(async (_request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  await deletePosition(userId, id);
  return ok({ ok: true });
});
