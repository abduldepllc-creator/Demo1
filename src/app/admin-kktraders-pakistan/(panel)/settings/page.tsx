import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageFrame } from "@/components/admin/ui";
import { getSettings } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Settings" };

async function Content() {
  const settings = await getSettings();
  return <SettingsForm key={JSON.stringify(settings)} settings={settings} />;
}

export default function SettingsPage() {
  return (
    <PageFrame
      title="Settings"
      text="Delivery prices, contact details and the messages at the top of the website."
    >
      <Content />
    </PageFrame>
  );
}
