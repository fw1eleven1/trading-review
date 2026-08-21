import { LocalStorageDriver } from "@/lib/storage/local";
import { R2StorageDriver } from "@/lib/storage/r2";
import type { StorageDriver } from "@/lib/storage/types";

let cached: StorageDriver | undefined;

/** STORAGE_DRIVER 로 구현체를 고른다. 로컬 파일시스템과 Cloudflare R2 를 지원한다. */
export function getStorage(): StorageDriver {
  if (cached) return cached;

  const driver = process.env.STORAGE_DRIVER ?? "local";
  switch (driver) {
    case "local":
      cached = new LocalStorageDriver();
      return cached;
    case "r2":
      cached = new R2StorageDriver();
      return cached;
    default:
      throw new Error(`지원하지 않는 STORAGE_DRIVER 입니다: ${driver}`);
  }
}

export { buildObjectKey } from "@/lib/storage/key";
export { PROXY_PREFIX } from "@/lib/storage/proxy-prefix";
export type { StorageDriver, StoredObject } from "@/lib/storage/types";
