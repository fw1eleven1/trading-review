"use client";

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function parse(response: Response) {
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    // 열어둔 탭에서 세션이 만료된 경우. 에러 문구 대신 로그인 화면으로 넘긴다.
    // 라우터 이동이 아니라 전체 문서 로드를 쓰는 이유: 이미 받아둔 RSC 페이로드와
    // 클라이언트 상태에 이전 사용자의 데이터가 남아 있으므로 통째로 버려야 한다.
    if (response.status === 401 && typeof window !== "undefined") {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/login?next=${next}`;
    }
    throw new ApiClientError(body?.error ?? "요청에 실패했습니다.", response.status, body?.details);
  }
  return body;
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  return parse(response) as Promise<T>;
}

/** 어노테이션 완료 이미지를 업로드하고 접근 URL 을 돌려준다. */
export async function uploadImage(blob: Blob, filename = "chart.webp"): Promise<{ url: string; key: string }> {
  const form = new FormData();
  form.append("file", new File([blob], filename, { type: blob.type || "image/webp" }));
  const response = await fetch("/api/v1/images/upload", { method: "POST", body: form });
  return parse(response) as Promise<{ url: string; key: string }>;
}
