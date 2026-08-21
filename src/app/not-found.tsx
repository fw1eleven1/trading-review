import { SearchIcon } from "@/components/icons";
import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="card mx-auto grid max-w-lg place-items-center gap-4 px-6 py-16 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-border bg-surface-2 text-muted">
        <SearchIcon className="size-5" />
      </span>
      <div className="space-y-1.5">
        <p className="num text-2xl font-semibold tracking-tight text-muted-strong">404</p>
        <p className="text-sm leading-relaxed text-muted">
          요청한 기록을 찾을 수 없습니다. 이미 삭제되었거나 주소가 잘못되었을 수 있습니다.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <LinkButton href="/positions" variant="primary">
          거래 목록 보기
        </LinkButton>
        <LinkButton href="/" variant="ghost">
          캘린더로 이동
        </LinkButton>
      </div>
    </div>
  );
}
