import type { NextRequest } from "next/server";

import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { deleteTicker } from "@/server/tickers";

type Context = { params: Promise<{ id: string }> };

/** DELETE /api/v1/tickers/{id} — 등록 목록에서만 제거 (기록은 유지) */
export const DELETE = route(async (_request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  await deleteTicker(userId, id);
  return ok({ ok: true });
});
