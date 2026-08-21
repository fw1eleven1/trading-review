import type { NextRequest } from "next/server";

import { createTickerSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { createTicker, listTickerSymbols } from "@/server/tickers";

/** GET /api/v1/tickers — 티커 자동완성 후보 (등록 목록 + 기록에 쓰인 티커) */
export const GET = route(async () => {
  const userId = await getApiUserId();
  return ok({ items: await listTickerSymbols(userId) });
});

/** POST /api/v1/tickers — 티커 미리 등록 */
export const POST = route(async (request: NextRequest) => {
  const userId = await getApiUserId();
  const { symbol } = createTickerSchema.parse(await request.json());
  return ok(await createTicker(userId, symbol), 201);
});
