"use client";

import { useEffect } from "react";

import { AlertIcon } from "@/components/icons";
import { Button, LinkButton } from "@/components/ui";

/** Next 16 의 error 파일 규약은 reset 이 아니라 retry 를 넘겨준다. */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="card mx-auto grid max-w-lg place-items-center gap-4 px-6 py-16 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-loss/30 bg-loss-soft/40 text-loss">
        <AlertIcon className="size-5" />
      </span>
      <div className="space-y-1.5">
        <p className="text-base font-medium">화면을 불러오지 못했습니다.</p>
        <p className="text-sm leading-relaxed text-muted">
          일시적인 문제일 수 있습니다. 다시 시도해도 같은 화면이 나오면 데이터베이스 연결 상태를 확인해 주세요.
        </p>
        {error.digest ? <p className="num text-[11px] text-muted/60">digest: {error.digest}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={retry}>다시 시도</Button>
        <LinkButton href="/" variant="ghost">
          캘린더로 이동
        </LinkButton>
      </div>
    </div>
  );
}
