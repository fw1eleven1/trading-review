import Link from "next/link";

import { ChevronRight, TrendDown, TrendUp } from "@/components/icons";
import { Badge, OpenBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { RESULT_LABEL, SIDE_LABEL, formatLeverage, formatMoney, formatQuantity, formatRate } from "@/lib/format";
import type { PnlDisplay } from "@/lib/settings";
import { formatLocal } from "@/lib/timezone";
import type { PositionDto } from "@/server/dto";

export function PositionRow({
  position,
  index = 0,
  pnlDisplay = "amount",
}: {
  position: PositionDto;
  index?: number;
  pnlDisplay?: PnlDisplay;
}) {
  const closed = position.status === "CLOSED";
  const result = position.result;
  const pnlTone = result === "WIN" ? "text-win" : result === "LOSS" ? "text-loss" : "text-draw";
  const long = position.side === "LONG";
  const DirectionIcon = long ? TrendUp : TrendDown;

  return (
    <Link
      href={`/positions/${position.id}`}
      style={{ "--i": Math.min(index, 12) } as React.CSSProperties}
      className="rise group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors duration-200 hover:bg-surface-2/60 sm:grid-cols-[minmax(150px,15rem)_minmax(0,1fr)_auto] sm:px-5"
    >
      {/* 종목 · 방향 */}
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-md border border-border bg-surface-2 transition-colors",
            long ? "text-muted-strong group-hover:text-win" : "text-muted-strong group-hover:text-loss",
          )}
          title={long ? "롱 포지션" : "숏 포지션"}
        >
          <DirectionIcon className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium tracking-tight">{position.ticker}</span>
          <span className="num block text-[11px] text-muted">
            {SIDE_LABEL[position.side]} · {formatLeverage(position.leverage)}
          </span>
        </span>
      </div>

      {/* 가격 · 일시 */}
      <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-span-1 sm:order-none">
        <span className="flex items-start gap-x-4">
          <PriceCell label="진입가격" value={formatQuantity(position.entryPrice)} emphasis />
          <PriceCell label="진입시간" value={formatLocal(new Date(position.entryAt), "MM.dd HH:mm")} width="6.5rem" />
          <PriceCell label="종료가격" value={closed ? formatQuantity(position.exitPrice) : "—"} emphasis />
          <PriceCell
            label="종료시간"
            value={position.exitAt ? formatLocal(new Date(position.exitAt), "MM.dd HH:mm") : "—"}
            width="6.5rem"
          />
        </span>
        {position.tags.length > 0 ? (
          <span className="hidden items-center gap-1 lg:flex">
            {position.tags.slice(0, 2).map((tag) => (
              <span key={tag.id} className="rounded border border-border/80 px-1.5 py-0.5 text-[10px] text-muted">
                {tag.name}
              </span>
            ))}
            {position.tags.length > 2 ? (
              <span className="num text-[10px] text-muted/60">+{position.tags.length - 2}</span>
            ) : null}
          </span>
        ) : null}
      </div>

      {/* 결과 */}
      <div className="flex items-center justify-end gap-3 justify-self-end">
        {closed ? (
          <div className="text-right">
            {pnlDisplay === "rate" ? (
              // 금액을 감춘 모드 — 수익률 한 줄만 남기고 자리 높이는 그대로 둔다.
              <p className={cn("num py-1.5 text-sm font-semibold tracking-tight", pnlTone)}>
                {formatRate(position.pnlRate)}
              </p>
            ) : (
              <>
                <p className={cn("num text-sm font-semibold tracking-tight", pnlTone)}>
                  {formatMoney(position.pnlAmount, { sign: true })}
                </p>
                <p className={cn("num text-[11px]", result === "DRAW" ? "text-muted" : `${pnlTone} opacity-75`)}>
                  {formatRate(position.pnlRate)}
                </p>
              </>
            )}
          </div>
        ) : (
          <OpenBadge />
        )}

        {result ? (
          <Badge tone={result === "WIN" ? "win" : result === "LOSS" ? "loss" : "draw"} className="w-7 justify-center">
            {RESULT_LABEL[result]}
          </Badge>
        ) : (
          <span className="w-7" />
        )}

        <ChevronRight className="size-4 text-muted/40 transition-colors group-hover:text-accent" />
      </div>
    </Link>
  );
}

function PriceCell({
  label,
  value,
  width = "5rem",
  emphasis = false,
}: {
  label: string;
  value: string;
  width?: string;
  emphasis?: boolean;
}) {
  return (
    <span className="block" style={{ minWidth: width }}>
      <span className="block text-[10px] leading-4 tracking-wide text-muted/60">{label}</span>
      <span
        className={cn(
          "num block tabular-nums",
          emphasis
            ? "text-sm font-semibold leading-5 tracking-tight text-foreground"
            : "text-xs leading-5 text-muted-strong",
        )}
      >
        {value}
      </span>
    </span>
  );
}
