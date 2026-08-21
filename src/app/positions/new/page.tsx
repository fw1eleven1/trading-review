import { PositionForm } from "@/components/position-form";
import { PageHeader } from "@/components/ui";
import { getCurrentUserId } from "@/server/current-user";
import { getSettings } from "@/server/settings";
import { listTags } from "@/server/tags";
import { listTickerSymbols } from "@/server/tickers";

export const dynamic = "force-dynamic";

export default async function NewPositionPage() {
  const userId = await getCurrentUserId();
  const [tags, tickers, settings] = await Promise.all([listTags(userId), listTickerSymbols(userId), getSettings()]);

  return (
    <div>
      <PageHeader
        eyebrow="OPEN · 새 거래"
        title="거래 기록"
        description="진입만 먼저 기록해 두고, 포지션을 정리한 뒤 종료 정보를 붙일 수 있습니다."
      />
      <PositionForm mode="create" tags={tags} tickers={tickers} pnlDisplay={settings.pnlDisplay} />
    </div>
  );
}
