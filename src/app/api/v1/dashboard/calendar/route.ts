import type { NextRequest } from "next/server";

import { calendarQuerySchema } from "@/lib/validation";
import { getCalendar } from "@/server/calendar";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";

/** GET /api/v1/dashboard/calendar?year=2026&month=8 */
export const GET = route(async (request: NextRequest) => {
  const userId = await getApiUserId();
  const { year, month } = calendarQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  return ok(await getCalendar(userId, year, month));
});
