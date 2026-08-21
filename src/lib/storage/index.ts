import { LocalStorageDriver } from "@/lib/storage/local";
import type { StorageDriver } from "@/lib/storage/types";

let cached: StorageDriver | undefined;

/**
 * STORAGE_DRIVER 로 구현체를 고른다. v1 은 local 만 지원하며,
 * S3 / Cloudflare R2 드라이버를 추가할 때 여기에 분기를 넣는다.
 */
export function getStorage(): StorageDriver {
  if (cached) return cached;

  const driver = process.env.STORAGE_DRIVER ?? "local";
  switch (driver) {
    case "local":
      cached = new LocalStorageDriver();
      return cached;
    default:
      throw new Error(`지원하지 않는 STORAGE_DRIVER 입니다: ${driver}`);
  }
}

export { buildObjectKey } from "@/lib/storage/local";
export type { StorageDriver, StoredObject } from "@/lib/storage/types";
