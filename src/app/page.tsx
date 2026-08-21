import { CalendarGrid } from "@/components/calendar-grid";
import { EquityCurve } from "@/components/equity-curve";
import { MonthSwitcher } from "@/components/month-switcher";
import { SummaryCards } from "@/components/summary-cards";
import { PageHeader } from "@/components/ui";
import { toLocalDateKey } from "@/lib/timezone";
import { getCalendar } from "@/server/calendar";
import { getCurrentUserId } from "@/server/current-user";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

function resolveMonth(searchParams: Record<string, string | string[] | undefined>) {
  const now = new Date();
  const localToday = toLocalDateKey(now);
  const [ty, tm] = localToday.split("-").map(Number);

  const rawYear = Number(Array.isArray(searchParams.year) ? searchParams.year[0] : searchParams.year);
  const rawMonth = Number(Array.isArray(searchParams.month) ? searchParams.month[0] : searchParams.month);

  const year = Number.isInteger(rawYear) && rawYear >= 1970 && rawYear <= 2999 ? rawYear : ty;
  const month = Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : tm;

  return { year, month, today: localToday };
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const { year, month, today } = resolveMonth(params);

  const userId = await getCurrentUserId();
  const [{ summary, calendarDays }, settings] = await Promise.all([
    getCalendar(userId, year, month),
    getSettings(),
  ]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Monthly Review"
        title={
          <span className="flex items-baseline gap-2">
            <span className="num">{year}</span>
            <span className="text-muted/60">/</span>
            <span className="num">{String(month).padStart(2, "0")}</span>
            <span className="text-base font-normal text-muted">월 매매 리뷰</span>
          </span>
        }
        description={
          settings.pnlDisplay === "rate"
            ? "종료일 기준 승패와 수익률, 진입일 기준 진행중인 포지션을 함께 표시합니다. (손익 금액 숨김)"
            : "종료일 기준 승패와 손익, 진입일 기준 진행중인 포지션을 함께 표시합니다."
        }
        actions={<MonthSwitcher year={year} month={month} />}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <EquityCurve year={year} month={month} days={calendarDays} pnlDisplay={settings.pnlDisplay} />
        <SummaryCards summary={summary} pnlDisplay={settings.pnlDisplay} />
      </div>

      <CalendarGrid
        year={year}
        month={month}
        days={calendarDays}
        today={today}
        pnlDisplay={settings.pnlDisplay}
      />
    </div>
  );
}
