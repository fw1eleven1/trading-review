import { PROXY_PREFIX } from "@/lib/storage/proxy-prefix";

/**
 * 공개 공유 링크의 경로 규칙.
 *
 * 서버(DTO 조립)와 클라이언트(링크 복사), 그리고 공유 화면의 이미지 프록시가
 * 같은 규칙을 봐야 하므로 한곳에 모아 둔다. 절대 URL 은 호스트를 알아야 만들 수 있어
 * 브라우저에서 `origin` 을 붙여 조립한다 — 서버에 배포 도메인을 따로 설정하지 않아도 된다.
 */

/** 토큰은 URL 세그먼트로 그대로 쓸 수 있는 hex 문자열이다. */
export const SHARE_TOKEN_PATTERN = /^[0-9a-f]{32}$/;

export function isShareToken(value: string): boolean {
  return SHARE_TOKEN_PATTERN.test(value);
}

export function toSharePath(token: string): string {
  return `/share/${token}`;
}

/** 공유 화면 전용 이미지 프록시 경로 접두사 */
export function shareImagePrefix(token: string): string {
  return `/api/v1/share/${token}/images/`;
}

/**
 * 저장된 이미지 URL 을 공유 화면에서 열 수 있는 URL 로 바꾼다.
 *
 * 로그인이 필요한 `/api/v1/images/{key}` 만 토큰이 걸린 공개 프록시로 돌린다.
 * R2 공개 도메인처럼 이미 인증 없이 열리는 절대 URL 은 그대로 둔다.
 */
export function toSharedImageUrl(url: string | null, token: string): string | null {
  if (!url) return null;
  if (!url.startsWith(PROXY_PREFIX)) return url;
  return `${shareImagePrefix(token)}${url.slice(PROXY_PREFIX.length)}`;
}
