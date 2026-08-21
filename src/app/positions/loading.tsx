import { Skeleton } from "@/components/ui";

export default function PositionsLoading() {
  return (
    <div className="space-y-4">
      <div className="mb-6 flex items-end justify-between gap-4 border-b border-border/70 pb-5">
        <div className="space-y-2.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-20" />
      </div>

      <div className="card space-y-3 p-4">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-9 w-full" />
      </div>

      <div className="card divide-y divide-border/60 overflow-hidden">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
            <Skeleton className="size-7 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-44 max-w-full" />
            </div>
            <Skeleton className="h-8 w-24 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
