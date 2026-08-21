import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { listTickers } from "@/server/positions";

/** GET /api/v1/tickers — 티커 자동완성 후보 */
export const GET = route(async () => {
  const userId = await getApiUserId();
  return ok({ items: await listTickers(userId) });
});
