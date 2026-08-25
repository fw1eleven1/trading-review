import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/server/session-token";

/**
 * 낙관적 인증 검사 (Next 16 에서 middleware 는 proxy 로 이름이 바뀌었다).
 *
 * 여기서는 쿠키 서명만 확인하고 DB 는 건드리지 않는다. proxy 는 prefetch 를 포함한
 * 모든 요청에서 실행되기 때문이다. 실제 방어선은 DAL(`@/server/current-user`)이며,
 * 이 파일은 로그인 화면으로 미리 걸러내 불필요한 렌더를 줄이는 역할만 한다.
 */

const AUTH_ROUTES = ["/login", "/signup"];

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const isAuthRoute = AUTH_ROUTES.includes(pathname);

  if (!session && !isAuthRoute) {
    const url = new URL("/login", request.url);
    // 로그인 후 원래 가려던 화면으로 되돌려 보낸다.
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (session && isAuthRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // API 는 리다이렉트 대신 401 JSON 으로 응답해야 하므로 제외한다.
    // /share 는 로그인 없이 여는 공개 링크라 여기서 걸러내면 안 된다.
    // 정적 자산까지 막으면 로그인 화면의 CSS/JS 가 함께 차단된다.
    "/((?!api|share|_next/static|_next/image|favicon.ico).*)",
  ],
};
