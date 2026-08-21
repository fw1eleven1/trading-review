import "server-only";

import { inArray, or } from "drizzle-orm";

import { db } from "@/db";
import { positions } from "@/db/schema";
import { getStorage } from "@/lib/storage";

/**
 * 더 이상 참조되지 않는 이미지를 스토리지에서 지운다.
 *
 * 오브젝트 키가 내용 해시라 같은 스크린샷을 다시 올리면 같은 오브젝트를 여러 기록이 공유한다.
 * 그래서 URL 하나를 지우기 전에 그 URL 을 아직 가리키는 행이 남아 있는지 먼저 확인한다.
 * (호출 측이 대상 행을 먼저 지운 뒤에 불러야 자기 자신이 참조로 잡히지 않는다.)
 *
 * 소유자와 무관하게 전체 테이블을 본다. 해시가 같으면 다른 사용자가 올린 같은 이미지도
 * 같은 오브젝트이므로, 내 기록을 지웠다고 남의 이미지를 깨뜨릴 수는 없다.
 */
export async function deleteUnreferencedImages(urls: (string | null | undefined)[]): Promise<void> {
  const targets = [...new Set(urls.filter((url): url is string => Boolean(url)))];
  if (targets.length === 0) return;

  const rows = await db
    .select({ entry: positions.entryImageUrl, exit: positions.exitImageUrl })
    .from(positions)
    .where(or(inArray(positions.entryImageUrl, targets), inArray(positions.exitImageUrl, targets)));

  const stillReferenced = new Set(
    rows.flatMap((row) => [row.entry, row.exit]).filter((url): url is string => Boolean(url)),
  );

  const storage = getStorage();

  await Promise.all(
    targets
      .filter((url) => !stillReferenced.has(url))
      .map(async (url) => {
        // 우리 스토리지가 만든 URL 이 아니면(외부 이미지 등) 건드리지 않는다.
        const key = storage.keyFromUrl(url);
        if (!key) return;

        try {
          await storage.delete(key);
        } catch (error) {
          // 기록 삭제는 이미 끝났다. 정리 실패로 요청까지 실패시키지 않고 고아 오브젝트로 남긴다.
          console.error("[storage] 이미지 삭제 실패", { key, error });
        }
      }),
  );
}
