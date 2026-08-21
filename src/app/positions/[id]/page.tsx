import { notFound } from "next/navigation";

import { ClosePositionPanel } from "@/components/close-position-panel";
import { DeletePositionButton } from "@/components/delete-position-button";
import { ArrowRight, ImageIcon, PencilIcon, TrendDown, TrendUp } from "@/components/icons";
import { ImagePreview } from "@/components/image-field";
import { Badge, LinkButton, OpenBadge, PageHeader, Panel } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  RESULT_LABEL,
  SIDE_LABEL,
  formatLeverage,
  formatMoney,
  formatQuantity,
  formatRate,
} from "@/lib/format";
import { formatLocal } from "@/lib/timezone";
import { getCurrentUserId } from "@/server/current-user";
import { getSettings } from "@/server/settings";
import { ApiError } from "@/server/http";
import { getPosition } from "@/server/positions";

export const dynamic = "force-dynamic";

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2.5 last:border-0 last:pb-0">
      <span className="text-xs text-muted">{label}</span>
      <span className={cn("num text-sm", tone)}>{value}</span>
    </div>
  );
}

export default async function PositionDetailPage({ params }: PageProps<"/positions/[id]"> ) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  const settings = await getSettings();
  const rateOnly = settings.pnlDisplay === "rate";

  let position;
  try {
    position = await getPosition(userId, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const closed = position.status === "CLOSED";
  const long = position.side === "LONG";
  // 가격 자체의 변동폭. 포지션 손익과 부호가 다를 수 있어(숏) 중립색으로만 보여준다.
  const priceMove =
    closed && position.exitPrice
      ? ((Number(position.exitPrice) - Number(position.entryPrice)) / Number(position.entryPrice)) * 100
      : null;
  const hasReview = position.tags.length > 0 || Boolean(position.entryMemo) || Boolean(position.exitMemo);
  const DirectionIcon = long ? TrendUp : TrendDown;
  const tone = position.result === "WIN" ? "text-win" : position.result === "LOSS" ? "text-loss" : "text-draw";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={closed ? "CLOSE · 종료된 포지션" : "OPEN · 진행중인 포지션"}
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-border bg-surface-2 text-muted-strong">
              <DirectionIcon className="size-4.5" />
            </span>
            <span className="num tracking-tight">{position.ticker}</span>
            <Badge tone="neutral">
              {SIDE_LABEL[position.side]} · {formatLeverage(position.leverage)}
            </Badge>
            {closed ? (
              position.result ? (
                <Badge tone={position.result === "WIN" ? "win" : position.result === "LOSS" ? "loss" : "draw"}>
                  {RESULT_LABEL[position.result]}
                </Badge>
              ) : null
            ) : (
              <OpenBadge />
            )}
          </span>
        }
        description={`진입 ${formatLocal(new Date(position.entryAt))}${
          closed && position.exitAt ? ` · 종료 ${formatLocal(new Date(position.exitAt))}` : " · 아직 종료하지 않은 포지션입니다"
        }`}
        actions={
          <>
            <LinkButton href={`/positions/${position.id}/edit`}>
              <PencilIcon className="size-4" />
              수정
            </LinkButton>
            <DeletePositionButton positionId={position.id} ticker={position.ticker} />
          </>
        }
      />

      {closed ? (
        <div className="space-y-2">
          <section className={cn("card grid gap-px overflow-hidden bg-border/70", rateOnly ? null : "sm:grid-cols-2")}>
            {rateOnly ? null : (
              <div className="bg-surface px-5 py-4">
                <p className="eyebrow">실현 손익</p>
                <p className={cn("num mt-2 text-[1.75rem] font-semibold leading-none tracking-tight", tone)}>
                  {formatMoney(position.pnlAmount, { sign: true })}
                </p>
              </div>
            )}
            <div className="bg-surface px-5 py-4">
              <p className="eyebrow">수익률</p>
              <p className={cn("num mt-2 text-[1.75rem] font-semibold leading-none tracking-tight", tone)}>
                {formatRate(position.pnlRate)}
              </p>
            </div>
          </section>
          <p className="px-1 text-[11px] leading-relaxed text-muted/80">
            {rateOnly
              ? "수익률은 수수료·펀딩비를 제외한 진입/종료 가격과 레버리지 기준 단순 계산입니다. 승·패는 입력한 손익금 부호로 판정합니다."
              : "손익금은 직접 입력한 값이며, 수익률은 수수료·펀딩비를 제외한 진입/종료 가격과 레버리지 기준 단순 계산입니다."}
          </p>
        </div>
      ) : null}

      <div className={cn("grid gap-5", closed ? null : "lg:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className="space-y-5">
          <Panel title="Trade Detail · 거래 내역">
            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-lg border border-border/70 bg-surface-2/40 px-5 py-4">
              <div className="min-w-28 flex-1">
                <p className="eyebrow">방향</p>
                <p
                  className={cn(
                    "mt-1.5 flex items-center gap-1.5 text-lg font-semibold tracking-tight",
                    long ? "text-win" : "text-loss",
                  )}
                >
                  <DirectionIcon className="size-4.5" />
                  {SIDE_LABEL[position.side]}
                </p>
              </div>
              <div className="h-9 w-px shrink-0 bg-border/70" />
              <div className="min-w-28 flex-1">
                <p className="eyebrow">진입가</p>
                <p className="num mt-1.5 text-lg tracking-tight">{formatQuantity(position.entryPrice)}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted/50" />
              <div className="min-w-28 flex-1">
                <p className="eyebrow">종료가</p>
                <p className={cn("num mt-1.5 text-lg tracking-tight", closed ? tone : "text-muted/60")}>
                  {closed ? formatQuantity(position.exitPrice) : "미정"}
                </p>
              </div>
              {priceMove != null ? (
                <div className="min-w-28 flex-1 text-right">
                  <p className="eyebrow">가격 변동</p>
                  <p className="num mt-1.5 text-lg tracking-tight text-muted-strong">
                    {priceMove > 0 ? "+" : ""}
                    {priceMove.toFixed(2)}%
                  </p>
                </div>
              ) : null}
            </div>

            <Row label="진입 일시" value={formatLocal(new Date(position.entryAt))} />
            <Row
              label="방향 · 레버리지"
              value={`${SIDE_LABEL[position.side]} · ${formatLeverage(position.leverage)}`}
              tone={long ? "text-win" : "text-loss"}
            />
            {closed ? (
              <Row label="종료 일시" value={position.exitAt ? formatLocal(new Date(position.exitAt)) : "—"} />
            ) : null}
          </Panel>

          {hasReview ? (
            <Panel title="Review · 매매 근거" bodyClassName="divide-y divide-border/60 p-0">
              {position.tags.length > 0 ? (
                <div className="px-4 py-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {position.tags.map((tag) => (
                      <Badge key={tag.id} tone="accent">
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {position.entryMemo ? (
                <div className="px-4 py-3.5">
                  <p className="eyebrow">OPEN · 진입 근거</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                    {position.entryMemo}
                  </p>
                </div>
              ) : null}

              {position.exitMemo ? (
                <div className="px-4 py-3.5">
                  <p className="eyebrow">CLOSE · 종료 근거</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                    {position.exitMemo}
                  </p>
                </div>
              ) : null}
            </Panel>
          ) : null}

          <Panel title="Chart · 차트 스크린샷" bodyClassName="grid gap-4 p-4 sm:grid-cols-2">
            <figure className="flex flex-col">
              <figcaption className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
                <ImageIcon className="size-3.5" />
                진입 차트
              </figcaption>
              <div className="flex-1">
                <ImagePreview label="진입 차트" url={position.entryImageUrl} />
              </div>
            </figure>
            <figure className="flex flex-col">
              <figcaption className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
                <ImageIcon className="size-3.5" />
                종료 차트
              </figcaption>
              <div className="flex-1">
                <ImagePreview label="종료 차트" url={position.exitImageUrl} />
              </div>
            </figure>
          </Panel>
        </div>

        {closed ? null : (
          <div>
            <ClosePositionPanel position={position} pnlDisplay={settings.pnlDisplay} />
          </div>
        )}
      </div>
    </div>
  );
}
