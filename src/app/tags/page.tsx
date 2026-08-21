import { TagManager } from "@/components/tag-manager";
import { TickerManager } from "@/components/ticker-manager";
import { PageHeader } from "@/components/ui";
import { getCurrentUserId } from "@/server/current-user";
import { listTags } from "@/server/tags";
import { listTickers } from "@/server/tickers";

export const dynamic = "force-dynamic";

export default async function TagsPage() {
  const userId = await getCurrentUserId();
  const [tags, tickers] = await Promise.all([listTags(userId), listTickers(userId)]);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        eyebrow="Setup Library"
        title="티커 · 태그"
        description="거래를 기록할 때 고를 항목을 미리 만들어 둡니다."
      />

      <div className="space-y-8">
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">티커</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              자주 거래하는 종목입니다. 등록해 두면 기록 화면의 티커 입력에서 자동완성 후보로 뜹니다.
            </p>
          </div>
          <TickerManager initialTickers={tickers} />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">진입 근거 태그</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              거래를 기록할 때 다중 선택할 수 있는 태그입니다. 같은 셋업끼리 묶어두면 승률을 비교하기 쉬워집니다.
            </p>
          </div>
          <TagManager initialTags={tags} />
        </section>
      </div>
    </div>
  );
}
