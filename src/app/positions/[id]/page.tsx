import { notFound } from "next/navigation";

import { ClosePositionPanel } from "@/components/close-position-panel";
import { DeletePositionButton } from "@/components/delete-position-button";
import { PencilIcon } from "@/components/icons";
import { PositionDetail } from "@/components/position-detail";
import { SharePositionButton } from "@/components/share-position-button";
import { LinkButton } from "@/components/ui";
import { getCurrentUserId } from "@/server/current-user";
import { getSettings } from "@/server/settings";
import { ApiError } from "@/server/http";
import { getPosition } from "@/server/positions";

export const dynamic = "force-dynamic";

export default async function PositionDetailPage({ params }: PageProps<"/positions/[id]">) {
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

  return (
    <PositionDetail
      position={position}
      rateOnly={rateOnly}
      actions={
        <>
          <SharePositionButton
            positionId={position.id}
            initialShare={position.share}
            defaultHideAmount={rateOnly}
          />
          <LinkButton href={`/positions/${position.id}/edit`}>
            <PencilIcon className="size-4" />
            수정
          </LinkButton>
          <DeletePositionButton positionId={position.id} ticker={position.ticker} />
        </>
      }
      aside={closed ? null : <ClosePositionPanel position={position} pnlDisplay={settings.pnlDisplay} />}
    />
  );
}
