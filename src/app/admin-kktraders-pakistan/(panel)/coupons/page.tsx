import type { Metadata } from "next";
import { CouponManager } from "@/components/admin/resources";
import { PageFrame } from "@/components/admin/ui";
import { currentTime } from "@/lib/admin-utils";
import { listRows } from "@/lib/data/admin";
import type { CouponRow } from "@/types/admin";

export const metadata: Metadata = { title: "Coupons" };

async function Content() {
  const { items } = await listRows<CouponRow>("coupons", { all: true });
  return <CouponManager rows={items} now={currentTime()} />;
}

export default function CouponsPage() {
  return (
    <PageFrame title="Coupons" text="Discount codes that customers enter at checkout.">
      <Content />
    </PageFrame>
  );
}
