import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (message = "대상을 찾을 수 없습니다.") => new ApiError(404, message);
export const badRequest = (message: string, details?: unknown) => new ApiError(400, message, details);

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** 라우트 핸들러 공통 에러 변환 */
export function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, details: error.details }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "요청 값이 올바르지 않습니다.",
        details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 422 },
    );
  }
  console.error("[api] unhandled error", error);
  return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
}

/** 라우트 핸들러를 감싸 try/catch 보일러플레이트를 제거한다. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleError(error);
    }
  };
}
