import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import type { PnlDisplay } from "@/lib/settings";
import type { CalendarSummaryDto } from "@/server/dto";

function Stat({
  label,
  value,
  tone,
  sub,
  children,
  index,
}: {
  label: string;
  value: string;
  tone?: string;
  sub?: string;
  children?: React.ReactNode;
  index: number;
}) {
  return (
    <div
      className="rise flex flex-col gap-1 bg-surface px-4 py-4 sm:px-5"
      style={{ "--i": index } as React.CSSProperties}
    >
      <p className="eyebrow">{label}</p>
      <p className={cn("num text-xl font-semibold tracking-tight sm:text-2xl", tone)}>{value}</p>
      {children}
      {sub ? <p className="text-xs text-muted">{sub}</p> : null}
    </div>
  );
}

/** 승·패·무 비율 막대 — 숫자 옆에서 분포를 한눈에 보여준다. */
function WinRateBar({ win, loss, draw }: { win: number; loss: number; draw: number }) {
  const total = win + loss + draw;
  if (total === 0) return <div className="my-1 h-1.5 rounded-full bg-surface-2" />;

  const segments = [
    { key: "win", value: win, className: "bg-win" },
    { key: "loss", value: loss, className: "bg-loss" },
    { key: "draw", value: draw, className: "bg-draw/60" },
  ].filter((segment) => segment.value > 0);

  return (
    <div className="my-1 flex h-1.5 gap-px overflow-hidden rounded-full bg-surface-2">
      {segments.map((segment) => (
        <span
          key={segment.key}
          className={cn("h-full first:rounded-l-full last:rounded-r-full", segment.className)}
          style={{ width: `${(segment.value / total) * 100}%` }}
        />
      ))}
    </div>
  );
}

export function SummaryCards({
  summary,
  pnlDisplay,
}: {
  summary: CalendarSummaryDto;
  pnlDisplay: PnlDisplay;
}) {
  const rateOnly = pnlDisplay === "rate";
  const pnl = Number(rateOnly ? summary.totalPnlRate : summary.totalPnlAmount);
  const pnlTone = pnl > 0 ? "text-win" : pnl < 0 ? "text-loss" : "text-foreground";

  return (
    <div className="card grid grid-cols-2 gap-px overflow-hidden bg-border/70">
      <Stat
        index={0}
        label={rateOnly ? "월 누적 수익률" : "월 실현 손익"}
        value={rateOnly ? formatRate(summary.totalPnlRate) : formatMoney(summary.totalPnlAmount, { sign: true })}
        tone={pnlTone}
        sub={`종료 ${summary.totalTrades}건 ${rateOnly ? "수익률 합" : "합계"}`}
      />
      <Stat index={1} label="승률" value={`${summary.winRate}%`} sub={`${summary.winCount}승 ${summary.lossCount}패 ${summary.drawCount}무`}>
        <WinRateBar win={summary.winCount} loss={summary.lossCount} draw={summary.drawCount} />
      </Stat>
      <Stat index={2} label="종료 거래" value={`${summary.totalTrades}건`} sub="이번 달 종료된 포지션" />
      <Stat
        index={3}
        label="진행중인 포지션"
        value={`${summary.openCount}건`}
        tone={summary.openCount > 0 ? "text-open" : undefined}
        sub="이번 달 진입 · 미종료"
      />
    </div>
  );
}
