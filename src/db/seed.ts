import "dotenv/config";

import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "@/db/schema";
import { tags, users } from "@/db/schema";
import { DEFAULT_TAGS } from "@/server/default-tags";
import { hashPassword } from "@/server/password";

/**
 * 개발용 기본 계정과 태그 프리셋을 준비한다.
 * 이미 있는 계정이면 비밀번호를 다시 설정하므로, 로컬 계정이 잠겼을 때 복구용으로도 쓸 수 있다.
 */
async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema, casing: "snake_case" });

  try {
    const email = (process.env.SEED_USER_EMAIL ?? "owner@trading-review.local").toLowerCase();
    const password = process.env.SEED_USER_PASSWORD ?? "trading1234";
    const passwordHash = await hashPassword(password);

    const [user] = await db
      .insert(users)
      .values({ email, passwordHash })
      .onConflictDoUpdate({ target: users.email, set: { passwordHash } })
      .returning();
    console.log(`✔ user  : ${user.email} (${user.id})`);
    console.log(`         비밀번호: ${password}`);

    await db
      .insert(tags)
      .values(DEFAULT_TAGS.map((name) => ({ userId: user.id, name })))
      .onConflictDoNothing();
    console.log(`✔ tags  : ${DEFAULT_TAGS.length}개 프리셋 준비 완료`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
