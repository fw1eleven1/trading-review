import { SettingsPanel } from "@/components/settings-panel";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        eyebrow="Preferences"
        title="설정"
        description="화면에 손익을 어떻게 표시할지 정합니다. 이 브라우저에만 적용됩니다."
      />
      <SettingsPanel settings={settings} />
    </div>
  );
}
