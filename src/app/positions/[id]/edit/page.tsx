import { notFound } from "next/navigation";

import { PositionForm } from "@/components/position-form";
import { PageHeader } from "@/components/ui";
import { ApiError } from "@/server/http";
import { getCurrentUserId } from "@/server/current-user";
import { getPosition } from "@/server/positions";
import { getSettings } from "@/server/settings";
import { listTags } from "@/server/tags";
import { listTickerSymbols } from "@/server/tickers";

export const dynamic = "force-dynamic";

export default async function EditPositionPage({ params }: PageProps<"/positions/[id]/edit">) {
  const { id } = await params;
  const userId = await getCurrentUserId();

  let position;
  try {
    position = await getPosition(userId, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const [tags, tickers, settings] = await Promise.all([listTags(userId), listTickerSymbols(userId), getSettings()]);

  return (
    <div>
      <PageHeader
        eyebrow="EDIT · 기록 수정"
        title="거래 기록 수정"
        description={`${position.ticker} · ${position.side === "LONG" ? "롱" : "숏"} 포지션의 기록을 수정합니다.`}
      />
      <PositionForm mode="edit" tags={tags} tickers={tickers} initial={position} pnlDisplay={settings.pnlDisplay} />
    </div>
  );
}
