import type { NextRequest } from "next/server";

import { createPositionSchema, listPositionsSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { createPosition, listPositions } from "@/server/positions";

/** GET /api/v1/positions — 포지션 목록 필터 조회 */
export const GET = route(async (request: NextRequest) => {
  const userId = await getApiUserId();
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const query = listPositionsSchema.parse(params);
  return ok(await listPositions(userId, query));
});

/** POST /api/v1/positions — 진입 기록 생성 (단독 진입 또는 종료 동시 기록) */
export const POST = route(async (request: NextRequest) => {
  const userId = await getApiUserId();
  const body = createPositionSchema.parse(await request.json());
  return ok(await createPosition(userId, body), 201);
});
