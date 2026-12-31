import type { Metadata } from "next";
import { BannerManager } from "@/components/admin/resources";
import { PageFrame } from "@/components/admin/ui";
import { listRows } from "@/lib/data/admin";
import type { BannerRow } from "@/types/admin";

export const metadata: Metadata = { title: "Banners" };

async function Content() {
  const { items } = await listRows<BannerRow>("banners", { all: true });
  return <BannerManager rows={items} />;
}

export default function BannersPage() {
  return (
    <PageFrame title="Banners" text="The large slides at the top of the home page.">
      <Content />
    </PageFrame>
  );
}
