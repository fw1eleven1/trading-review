import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CandleMark, ShareIcon } from "@/components/icons";
import { PositionDetail } from "@/components/position-detail";
import { SIDE_LABEL, formatLeverage } from "@/lib/format";
import { ApiError } from "@/server/http";
import { getSharedPosition } from "@/server/share";

export const dynamic = "force-dynamic";

/** 공유 링크는 받은 사람만 보면 되므로 검색엔진에는 올리지 않는다. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function SharedPositionPage({ params }: PageProps<"/share/[token]">) {
  const { token } = await params;

  let shared;
  try {
    shared = await getSharedPosition(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const { position, hideAmount } = shared;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/25 bg-accent-soft/40 px-4 py-3">
        <p className="flex items-center gap-2 text-xs leading-relaxed text-muted-strong">
          <ShareIcon className="size-4 shrink-0 text-accent" />
          공유된 거래 기록입니다 · <span className="num">{position.ticker}</span>{" "}
          {SIDE_LABEL[position.side]} {formatLeverage(position.leverage)}
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
        >
          <CandleMark className="size-4" />
          Trading Review
        </Link>
      </div>

      <PositionDetail position={position} rateOnly={hideAmount} />
    </div>
  );
}
