import { cn } from "@/lib/cn";
import { formatMoney, formatRate } from "@/lib/format";
import type { PnlDisplay } from "@/lib/settings";
import type { CalendarDayDto } from "@/server/dto";

const VIEW_W = 720;
const VIEW_H = 150;
const PAD_Y = 16;
const PAD_X = 10;

interface Point {
  day: number;
  daily: number;
  cumulative: number;
  closedCount: number;
}

/**
 * 월초부터 하루씩 누적한 손익. 거래가 없는 날은 직전 값을 그대로 잇는다.
 * 손익금을 감춘 모드에서는 같은 방식으로 수익률을 누적한다.
 */
function buildSeries(year: number, month: number, days: CalendarDayDto[], pnlDisplay: PnlDisplay): Point[] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const points: Point[] = [];
  let cumulative = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const entry = byDate.get(key);
    const daily = entry ? Number(pnlDisplay === "rate" ? entry.pnlRate : entry.pnlAmount) : 0;
    cumulative += daily;
    points.push({ day, daily, cumulative, closedCount: entry?.results.length ?? 0 });
  }
  return points;
}

/**
 * 일별 손익 막대 + 누적 손익 선.
 * 두 계열 모두 같은 y 스케일을 쓴다 (막대만 따로 확대해 과장하지 않는다).
 */
export function EquityCurve({
  year,
  month,
  days,
  pnlDisplay,
}: {
  year: number;
  month: number;
  days: CalendarDayDto[];
  pnlDisplay: PnlDisplay;
}) {
  const rateOnly = pnlDisplay === "rate";
  const title = rateOnly ? "누적 수익률" : "누적 손익";
  const formatValue = (value: number) => (rateOnly ? formatRate(value) : formatMoney(value, { sign: true }));
  const series = buildSeries(year, month, days, pnlDisplay);
  const lastTradedIndex = series.reduce((last, point, index) => (point.closedCount > 0 ? index : last), -1);

  if (lastTradedIndex < 0) {
    return (
      <section className="card px-5 py-6">
        <p className="eyebrow">{title}</p>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
          이번 달 종료된 거래가 아직 없습니다. 첫 거래를 종료하면 여기에 {title} 곡선이 그려집니다.
        </p>
      </section>
    );
  }

  const visible = series.slice(0, lastTradedIndex + 1);
  const values = visible.flatMap((point) => [point.cumulative, point.daily]);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;

  const x = (index: number) =>
    visible.length === 1 ? VIEW_W / 2 : PAD_X + (index / (visible.length - 1)) * (VIEW_W - PAD_X * 2);
  const y = (value: number) => VIEW_H - PAD_Y - ((value - min) / span) * (VIEW_H - PAD_Y * 2);

  const line = visible
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(2)} ${y(point.cumulative).toFixed(2)}`)
    .join(" ");
  const zeroY = y(0);
  const area = `${line} L${x(visible.length - 1).toFixed(2)} ${zeroY.toFixed(2)} L${x(0).toFixed(2)} ${zeroY.toFixed(2)} Z`;

  const final = visible[visible.length - 1].cumulative;
  const positive = final >= 0;
  const stroke = positive ? "var(--win)" : "var(--loss)";
  const barWidth = Math.min(14, Math.max(3, (VIEW_W / visible.length) * 0.42));
  const cumulativeValues = visible.map((point) => point.cumulative);

  return (
    <section className="card overflow-hidden">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-5 pb-4 pt-4">
        <div>
          <p className="eyebrow">{title}</p>
          <p className={cn("num mt-1.5 text-[1.75rem] font-semibold leading-none tracking-tight", positive ? "text-win" : "text-loss")}>
            {formatValue(final)}
          </p>
        </div>
        <dl className="flex items-center gap-6">
          <div className="text-right">
            <dt className="eyebrow">최고점</dt>
            <dd className="num mt-1.5 text-sm text-muted-strong">{formatValue(Math.max(...cumulativeValues))}</dd>
          </div>
          <div className="text-right">
            <dt className="eyebrow">최저점</dt>
            <dd className="num mt-1.5 text-sm text-muted-strong">{formatValue(Math.min(...cumulativeValues))}</dd>
          </div>
        </dl>
      </header>

      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        className="block h-32 w-full sm:h-36"
        role="img"
        aria-label={`${year}년 ${month}월 ${title} 곡선. 최종 ${formatValue(final)}`}
      >
        <defs>
          <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={positive ? 0.3 : 0.05} />
            <stop offset="100%" stopColor={stroke} stopOpacity={positive ? 0.02 : 0.3} />
          </linearGradient>
        </defs>

        {visible.map((point, index) =>
          point.daily === 0 ? null : (
            <rect
              key={`bar-${point.day}`}
              x={x(index) - barWidth / 2}
              y={Math.min(zeroY, y(point.daily))}
              width={barWidth}
              height={Math.max(1, Math.abs(zeroY - y(point.daily)))}
              rx="1"
              fill={point.daily > 0 ? "var(--win)" : "var(--loss)"}
              opacity="0.28"
            />
          ),
        )}

        <line
          x1="0"
          x2={VIEW_W}
          y1={zeroY}
          y2={zeroY}
          stroke="var(--border-strong)"
          strokeDasharray="5 6"
          vectorEffect="non-scaling-stroke"
        />
        <path d={area} fill="url(#equity-fill)" />
        <path
          d={line}
          fill="none"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="flex items-center justify-between border-t border-border/60 px-5 py-2">
        <span className="num text-[11px] text-muted/70">
          {month}월 1일
        </span>
        <span className="text-[11px] text-muted/70">
          막대 = 일별 실현 {rateOnly ? "수익률" : "손익"} · 선 = 누적
        </span>
        <span className="num text-[11px] text-muted/70">
          {month}월 {visible.length}일
        </span>
      </div>
    </section>
  );
}
