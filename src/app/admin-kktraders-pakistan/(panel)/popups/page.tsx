import type { Metadata } from "next";
import { PopupManager } from "@/components/admin/resources";
import { PageFrame } from "@/components/admin/ui";
import { currentTime } from "@/lib/admin-utils";
import { listRows } from "@/lib/data/admin";
import type { CouponRow, PopupRow } from "@/types/admin";

export const metadata: Metadata = { title: "Popups" };

async function Content() {
  const [popups, coupons] = await Promise.all([
    listRows<PopupRow>("popups", { all: true }),
    listRows<CouponRow>("coupons", { all: true }),
  ]);
  return <PopupManager rows={popups.items} now={currentTime()} coupons={coupons.items.map((c) => c.code)} />;
}

export default function PopupsPage() {
  return (
    <PageFrame
      title="Popups"
      text="Messages that open on the website. Changes reach customers within seconds."
    >
      <Content />
    </PageFrame>
  );
}
