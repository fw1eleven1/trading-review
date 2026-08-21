import type { NextRequest } from "next/server";

import { closePositionSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { closePosition } from "@/server/positions";

type Context = { params: Promise<{ id: string }> };

/** PATCH /api/v1/positions/{id}/close — 오픈된 포지션 종료 기록 */
export const PATCH = route(async (request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  const body = closePositionSchema.parse(await request.json());
  return ok(await closePosition(userId, id, body));
});
