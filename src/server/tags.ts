import "server-only";

import { and, asc, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { positionTags, tags } from "@/db/schema";
import type { TagDto } from "@/server/dto";
import { badRequest, notFound } from "@/server/http";

export async function listTags(userId: string): Promise<(TagDto & { usageCount: number })[]> {
  const rows = await db
    .select({
      id: tags.id,
      name: tags.name,
      usageCount: count(positionTags.positionId),
    })
    .from(tags)
    .leftJoin(positionTags, eq(positionTags.tagId, tags.id))
    .where(eq(tags.userId, userId))
    .groupBy(tags.id, tags.name)
    .orderBy(asc(tags.name));

  return rows;
}

export async function createTag(userId: string, name: string): Promise<TagDto> {
  const [existing] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.userId, userId), eq(tags.name, name)))
    .limit(1);
  if (existing) throw badRequest("이미 존재하는 태그입니다.");

  const [tag] = await db.insert(tags).values({ userId, name }).returning();
  return { id: tag.id, name: tag.name };
}

export async function deleteTag(userId: string, tagId: string): Promise<void> {
  const deleted = await db
    .delete(tags)
    .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
    .returning({ id: tags.id });
  if (deleted.length === 0) throw notFound("태그를 찾을 수 없습니다.");
}
