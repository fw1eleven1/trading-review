export interface StoredObject {
  /** 스토리지 내부 키 (예: 2026/08/1f3c....webp) */
  key: string;
  /** 클라이언트가 <img src> 로 바로 쓸 수 있는 경로 */
  url: string;
}

export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<StoredObject>;
  get(key: string): Promise<{ body: Buffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
  /** url 컬럼 값에서 스토리지 키를 역산한다. 외부 URL 이면 null. */
  keyFromUrl(url: string): string | null;
}
