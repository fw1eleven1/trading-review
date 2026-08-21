import { Skeleton } from "@/components/ui";

/** 대시보드 로딩 골격 — 실제 레이아웃과 같은 비율로 두어 콘텐츠 진입 시 점프를 없앤다. */
export default function DashboardLoading() {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="mb-6 flex items-end justify-between gap-4 border-b border-border/70 pb-5">
        <div className="space-y-2.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-36" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="card space-y-4 p-5">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-28 w-full" />
        </div>
        <div className="card grid grid-cols-2 gap-px overflow-hidden bg-border/70">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-2.5 bg-surface px-4 py-4 sm:px-5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border/70 bg-surface-2/40">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="grid place-items-center px-2 py-2.5">
              <Skeleton className="h-3 w-4" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: 35 }, (_, index) => (
            <div key={index} className="min-h-24 border-b border-r border-border/50 p-2 sm:min-h-28">
              <Skeleton className="size-5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
