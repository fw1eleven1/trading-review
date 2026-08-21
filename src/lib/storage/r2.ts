import {
  DeleteObjectCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { PROXY_PREFIX } from "@/lib/storage/proxy-prefix";
import type { StorageDriver, StoredObject } from "@/lib/storage/types";

/**
 * 업로드 오브젝트에 붙이는 캐시 헤더.
 * 키가 내용 해시라 같은 키에 다른 이미지가 올라올 일이 없으므로 immutable 로 둔다.
 */
const CACHE_CONTROL = "public, max-age=31536000, immutable";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
  return value;
}

/**
 * Cloudflare R2 드라이버. S3 호환 API 를 쓴다.
 *
 * 공개 URL 모드와 프록시 모드 두 가지로 동작한다.
 * - `R2_PUBLIC_HOST` 가 있으면 버킷에 연결한 커스텀 도메인 URL 을 그대로 돌려준다.
 *   읽기가 Cloudflare 엣지에서 끝나 서버를 거치지 않는 대신, URL 을 아는 사람은 누구나 볼 수 있다.
 *   (키가 32자 해시라 추측은 어렵지만 인증이 걸리지는 않는다.)
 * - 비어 있으면 기존 로컬 드라이버와 같은 `/api/v1/images/{key}` 경로를 돌려준다.
 *   버킷을 비공개로 두고 로그인한 사용자에게만 이미지를 내보낼 수 있다. 매매 일지 스크린샷은
 *   개인 기록이므로 기본값은 이쪽이다.
 */
export class R2StorageDriver implements StorageDriver {
  private client: S3Client | undefined;

  /**
   * 클라이언트는 첫 요청 때 만든다. 모듈 최상단에서 만들면 R2 환경변수가 없다는 것만으로
   * 이 모듈을 import 한 라우트 전체가 죽는다.
   */
  private getClient(): S3Client {
    if (!this.client) {
      this.client = new S3Client({
        region: "auto",
        endpoint: `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
          secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
        },
      });
    }
    return this.client;
  }

  private get bucket(): string {
    return requireEnv("R2_BUCKET");
  }

  /** 스킴 없는 호스트만 담긴다. 없으면 프록시 모드. */
  private get publicHost(): string | undefined {
    return process.env.R2_PUBLIC_HOST || undefined;
  }

  /**
   * 키로 클라이언트가 쓸 URL 을 만든다.
   * 키 세그먼트마다 인코딩한다 — 키 전체에 encodeURIComponent 를 걸면 경로 구분자까지 %2F 가 된다.
   */
  private urlFor(key: string): string {
    const encoded = key.split("/").map(encodeURIComponent).join("/");
    const host = this.publicHost;
    return host ? `https://${host}/${encoded}` : `${PROXY_PREFIX}${encoded}`;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<StoredObject> {
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType || "application/octet-stream",
        CacheControl: CACHE_CONTROL,
      }),
    );
    return { key, url: this.urlFor(key) };
  }

  async get(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    try {
      const object = await this.getClient().send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!object.Body) return null;
      return {
        body: Buffer.from(await object.Body.transformToByteArray()),
        contentType: object.ContentType ?? "application/octet-stream",
      };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await this.getClient().send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  /**
   * url 컬럼 값에서 키를 역산한다.
   * 공개 URL 모드로 바꾸기 전에 저장된 프록시 경로도 함께 받아 준다 — 두 형태가 DB 에 섞여 있어도
   * 삭제·재조회가 깨지지 않는다.
   */
  keyFromUrl(url: string): string | null {
    if (url.startsWith(PROXY_PREFIX)) {
      return decodePath(url.slice(PROXY_PREFIX.length));
    }

    const host = this.publicHost;
    if (host && url.startsWith(`https://${host}/`)) {
      return decodePath(url.slice(`https://${host}/`.length));
    }

    return null;
  }
}

function decodePath(path: string): string | null {
  try {
    return path
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
  } catch {
    // 잘못 인코딩된 URL 은 우리 키가 아니다.
    return null;
  }
}

/** SDK 는 없는 오브젝트를 NoSuchKey 로, 혹은 상태코드만 있는 404 로 던진다. */
function isNotFound(error: unknown): boolean {
  if (error instanceof NoSuchKey) return true;
  const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
  return status === 404;
}
