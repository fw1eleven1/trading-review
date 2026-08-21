import Link from "next/link";

import { cn } from "@/lib/cn";
import { formatPnl, RESULT_LABEL } from "@/lib/format";
import type { PnlDisplay } from "@/lib/settings";
import type { CalendarDayDto } from "@/server/dto";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const RESULT_TONE = {
  WIN: "bg-win/15 text-win",
  LOSS: "bg-loss/15 text-loss",
  DRAW: "bg-surface-3 text-draw",
} as const;

const MAX_VISIBLE_RESULTS = 4;

interface Cell {
  key: string;
  date: string | null;
  dayOfMonth: number;
  weekday: number;
  data?: CalendarDayDto;
}

/** 일요일 시작 기준으로 해당 월의 주 단위 그리드를 만든다. */
function buildCells(year: number, month: number, byDate: Map<string, CalendarDayDto>): Cell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leading = first.getUTCDay();

  const cells: Cell[] = [];
  for (let i = 0; i < leading; i += 1) {
    cells.push({ key: `pad-${i}`, date: null, dayOfMonth: 0, weekday: i });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({
      key: date,
      date,
      dayOfMonth: day,
      weekday: (leading + day - 1) % 7,
      data: byDate.get(date),
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ key: `tail-${cells.length}`, date: null, dayOfMonth: 0, weekday: cells.length % 7 });
  }
  return cells;
}

/**
 * 손익 크기에 비례한 셀 배경.
 * 그 달의 최대 손익 절대값을 기준으로 정규화해, 달마다 대비가 무너지지 않게 한다.
 */
function heatStyle(pnl: number, scale: number): React.CSSProperties | undefined {
  if (pnl === 0 || scale === 0) return undefined;
  const ratio = Math.min(1, Math.abs(pnl) / scale);
  const strength = (6 + ratio * 16).toFixed(1);
  const color = pnl > 0 ? "var(--win)" : "var(--loss)";
  return { backgroundColor: `color-mix(in oklab, ${color} ${strength}%, transparent)` };
}

export function CalendarGrid({
  year,
  month,
  days,
  today,
  pnlDisplay,
}: {
  year: number;
  month: number;
  days: CalendarDayDto[];
  today: string;
  pnlDisplay: PnlDisplay;
}) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const cells = buildCells(year, month, byDate);
  // 히트맵 농도는 화면에 실제로 보이는 지표(손익금 또는 수익률)를 기준으로 정규화한다.
  const metricOf = (day: CalendarDayDto) => Number(pnlDisplay === "rate" ? day.pnlRate : day.pnlAmount);
  const scale = Math.max(0, ...days.map((day) => Math.abs(metricOf(day))));

  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border/70 bg-surface-2/40">
        {WEEKDAYS.map((label, index) => (
          <div
            key={label}
            className={cn(
              "px-2 py-2.5 text-center text-[11px] font-medium tracking-wide",
              index === 0 ? "text-loss/70" : index === 6 ? "text-win/70" : "text-muted",
            )}
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((cell, index) => {
          if (!cell.date) {
            return (
              <div
                key={cell.key}
                className="min-h-24 border-b border-r border-border/50 bg-background/30 sm:min-h-28"
              />
            );
          }

          const data = cell.data;
          const pnl = data ? metricOf(data) : 0;
          const isToday = cell.date === today;
          const results = data?.results ?? [];
          const overflow = results.length - MAX_VISIBLE_RESULTS;

          return (
            <Link
              key={cell.key}
              href={`/positions?from=${cell.date}T00:00:00&to=${cell.date}T23:59:59`}
              style={{ ...heatStyle(pnl, scale), "--i": index % 7 } as React.CSSProperties}
              className={cn(
                "rise group relative flex min-h-24 flex-col border-b border-r border-border/50 p-1.5 transition-[background-color,box-shadow] duration-200 sm:min-h-28 sm:p-2",
                "hover:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_35%,transparent)]",
              )}
            >
              <div className="flex items-start justify-between gap-1">
                <span
                  className={cn(
                    "num inline-grid size-5 place-items-center rounded text-[11px]",
                    isToday
                      ? "bg-accent font-semibold text-[#04120f]"
                      : cell.weekday === 0
                        ? "text-loss/70"
                        : cell.weekday === 6
                          ? "text-win/70"
                          : "text-muted",
                  )}
                >
                  {cell.dayOfMonth}
                </span>

                {data && data.openPositionsCount > 0 ? (
                  <span className="flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-open">
                    <span className="size-1.5 shrink-0 rounded-full bg-open" />
                    진행중 {data.openPositionsCount}건
                  </span>
                ) : null}
              </div>

              {results.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {results.slice(0, MAX_VISIBLE_RESULTS).map((result, resultIndex) => (
                    <span
                      key={`${cell.date}-${resultIndex}`}
                      className={cn(
                        "grid size-5 place-items-center rounded text-[11px] font-semibold",
                        RESULT_TONE[result],
                      )}
                    >
                      {RESULT_LABEL[result]}
                    </span>
                  ))}
                  {overflow > 0 ? (
                    <span className="num grid size-5 place-items-center rounded bg-surface-3 text-[10px] text-muted">
                      +{overflow}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {data && results.length > 0 ? (
                <p
                  className={cn(
                    "num mt-auto pt-1.5 text-[11px] font-medium tracking-tight",
                    pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-muted",
                  )}
                >
                  {formatPnl(pnlDisplay, { amount: data.pnlAmount, rate: data.pnlRate })}
                </p>
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
