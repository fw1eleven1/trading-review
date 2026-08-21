import { TagManager } from "@/components/tag-manager";
import { PageHeader } from "@/components/ui";
import { getCurrentUserId } from "@/server/current-user";
import { listTags } from "@/server/tags";

export const dynamic = "force-dynamic";

export default async function TagsPage() {
  const userId = await getCurrentUserId();
  const tags = await listTags(userId);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        eyebrow="Setup Library"
        title="진입 근거 태그"
        description="거래를 기록할 때 다중 선택할 수 있는 태그입니다. 같은 셋업끼리 묶어두면 승률을 비교하기 쉬워집니다."
      />
      <TagManager initialTags={tags} />
    </div>
  );
}
