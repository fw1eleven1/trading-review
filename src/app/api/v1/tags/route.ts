import type { NextRequest } from "next/server";

import { createTagSchema } from "@/lib/validation";
import { getApiUserId } from "@/server/current-user";
import { ok, route } from "@/server/http";
import { createTag, listTags } from "@/server/tags";

/** GET /api/v1/tags — 진입 근거 태그 목록 */
export const GET = route(async () => {
  const userId = await getApiUserId();
  return ok({ items: await listTags(userId) });
});

/** POST /api/v1/tags — 진입 근거 태그 등록 */
export const POST = route(async (request: NextRequest) => {
  const userId = await getApiUserId();
  const { name } = createTagSchema.parse(await request.json());
  return ok(await createTag(userId, name), 201);
});
