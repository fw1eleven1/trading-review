import type { NextRequest } from "next/server";

import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { deleteTag } from "@/server/tags";

type Context = { params: Promise<{ id: string }> };

/** DELETE /api/v1/tags/{id} */
export const DELETE = route(async (_request: NextRequest, { params }: Context) => {
  const userId = await getApiUserId();
  const { id } = await params;
  await deleteTag(userId, id);
  return ok({ ok: true });
});
