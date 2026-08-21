import Link from "next/link";

import { ChartIcon, ChevronLeft, ChevronRight } from "@/components/icons";
import { PositionFilters } from "@/components/position-filters";
import { PositionRow } from "@/components/position-row";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import { sumPnl, sumRate } from "@/lib/pnl";
import { listPositionsSchema } from "@/lib/validation";
import { getCurrentUserId } from "@/server/current-user";
import { listPositions } from "@/server/positions";
import { getSettings } from "@/server/settings";
import { listTags } from "@/server/tags";
import { listTickerSymbols } from "@/server/tickers";

export const dynamic = "force-dynamic";

/** 페이지가 많아져도 폭이 늘어나지 않도록 현재 페이지 주변만 노출한다. */
function pageWindow(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set<number>([1, total, current]);
  for (let offset = 1; offset <= 1; offset += 1) {
    if (current - offset > 1) pages.add(current - offset);
    if (current + offset < total) pages.add(current + offset);
  }

  const sorted = [...pages].sort((a, b) => a - b);
  const output: (number | "gap")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) output.push("gap");
    output.push(page);
  });
  return output;
}

export default async function PositionsPage({ searchParams }: PageProps<"/positions">) {
  const params = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );

  const parsed = listPositionsSchema.safeParse(flat);
  const query = parsed.success ? parsed.data : listPositionsSchema.parse({});

  const userId = await getCurrentUserId();
  const [result, tags, tickers, settings] = await Promise.all([
    listPositions(userId, query),
    listTags(userId),
    listTickerSymbols(userId),
    getSettings(),
  ]);

  const rateOnly = settings.pnlDisplay === "rate";
  const closed = result.items.filter((item) => item.status === "CLOSED");
  const pageSum =
    closed.length === 0
      ? null
      : rateOnly
        ? sumRate(closed.map((item) => item.pnlRate ?? "0"))
        : sumPnl(closed.map((item) => item.pnlAmount ?? "0"));
  const pagePositive = pageSum != null && Number(pageSum) >= 0;

  const hrefForPage = (page: number) => {
    const next = new URLSearchParams(flat as Record<string, string>);
    next.set("page", String(page));
    return `/positions?${next}`;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Trade Log"
        title="거래 목록"
        description="필터로 기간·종목·태그를 좁혀 매매 패턴을 확인합니다."
        actions={
          <span className="num rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted-strong">
            {result.total}건
          </span>
        }
      />

      <PositionFilters tags={tags} tickers={tickers} />

      {result.items.length === 0 ? (
        <EmptyState
          title="조건에 맞는 거래가 없습니다."
          description="필터를 바꾸거나, 새 거래를 기록해 매매 기록을 쌓아보세요."
          icon={<ChartIcon className="size-5" />}
          action={
            <LinkButton href="/positions/new" variant="primary">
              거래 기록하기
            </LinkButton>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border/70 bg-surface-2/30 px-4 py-2.5 sm:px-5">
            <span className="eyebrow leading-5">
              {result.page} / {result.totalPages} 페이지 · {result.items.length}건 표시
            </span>
            {pageSum != null ? (
              <span className="eyebrow flex items-baseline gap-1.5 leading-5">
                이 페이지 종료 {closed.length}건 {rateOnly ? "수익률 합" : "합계"}
                <span className={cn("num text-[11px] font-semibold tracking-normal", pagePositive ? "text-win" : "text-loss")}>
                  {rateOnly ? formatRate(pageSum) : formatMoney(pageSum, { sign: true })}
                </span>
              </span>
            ) : null}
          </div>

          <div className="divide-y divide-border/60">
            {result.items.map((position, index) => (
              <PositionRow
                key={position.id}
                position={position}
                index={index}
                pnlDisplay={settings.pnlDisplay}
              />
            ))}
          </div>
        </div>
      )}

      {result.totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-1 pt-2" aria-label="페이지 이동">
          <PagerLink href={hrefForPage(Math.max(1, result.page - 1))} disabled={result.page === 1} label="이전 페이지">
            <ChevronLeft className="size-4" />
          </PagerLink>

          {pageWindow(result.page, result.totalPages).map((entry, index) =>
            entry === "gap" ? (
              <span key={`gap-${index}`} className="num px-1 text-xs text-muted/50">
                ···
              </span>
            ) : (
              <Link
                key={entry}
                href={hrefForPage(entry)}
                aria-current={entry === result.page ? "page" : undefined}
                className={cn(
                  "num grid size-8 place-items-center rounded-md text-xs transition-colors duration-200",
                  entry === result.page
                    ? "bg-accent font-semibold text-[#04120f]"
                    : "text-muted hover:bg-surface-2 hover:text-foreground",
                )}
              >
                {entry}
              </Link>
            ),
          )}

          <PagerLink
            href={hrefForPage(Math.min(result.totalPages, result.page + 1))}
            disabled={result.page === result.totalPages}
            label="다음 페이지"
          >
            <ChevronRight className="size-4" />
          </PagerLink>
        </nav>
      ) : null}
    </div>
  );
}

function PagerLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-md text-muted/25">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={label}
      className="grid size-8 place-items-center rounded-md text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-foreground"
    >
      {children}
    </Link>
  );
}
