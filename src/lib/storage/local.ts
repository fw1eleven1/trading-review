import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import type { StorageDriver, StoredObject } from "@/lib/storage/types";

const PUBLIC_PREFIX = "/api/v1/images/";

/**
 * 로컬 파일시스템 드라이버.
 * public/ 이 아닌 별도 디렉터리에 저장하고 /api/v1/images/[...key] 라우트로 스트리밍한다.
 * 나중에 S3 / R2 로 갈아끼울 때 이 파일만 대체하면 된다.
 */
export class LocalStorageDriver implements StorageDriver {
  private readonly root: string;

  constructor(root = process.env.LOCAL_STORAGE_DIR ?? "./storage/uploads") {
    this.root = path.resolve(/* turbopackIgnore: true */ process.cwd(), root);
  }

  /** 상위 경로 탈출(../)을 차단한 절대 경로 해석 */
  private resolveKey(key: string): string {
    const target = path.resolve(this.root, key);
    if (target !== this.root && !target.startsWith(this.root + path.sep)) {
      throw new Error("허용되지 않은 스토리지 경로입니다.");
    }
    return target;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<StoredObject> {
    const target = this.resolveKey(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, body);
    await fs.writeFile(`${target}.meta`, contentType, "utf8");
    return { key, url: `${PUBLIC_PREFIX}${key}` };
  }

  async get(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    const target = this.resolveKey(key);
    if (!existsSync(target)) return null;
    const body = await fs.readFile(target);
    const contentType = existsSync(`${target}.meta`)
      ? await fs.readFile(`${target}.meta`, "utf8")
      : guessContentType(target);
    return { body, contentType };
  }

  async delete(key: string): Promise<void> {
    const target = this.resolveKey(key);
    await fs.rm(target, { force: true });
    await fs.rm(`${target}.meta`, { force: true });
  }

  keyFromUrl(url: string): string | null {
    if (!url.startsWith(PUBLIC_PREFIX)) return null;
    return url.slice(PUBLIC_PREFIX.length);
  }
}

function guessContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".webp") return "image/webp";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  return "application/octet-stream";
}

/** 내용 해시 기반 키 — 같은 이미지를 두 번 올려도 중복 저장되지 않는다. */
export function buildObjectKey(body: Buffer, extension: string, at: Date): string {
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 32);
  const yyyy = at.getUTCFullYear();
  const mm = String(at.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}/${mm}/${hash}.${extension}`;
}
