import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { NewOrderForm } from "@/components/admin/new-order-form";
import { PageFrame } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { getSettings } from "@/lib/data/admin";

export const metadata: Metadata = { title: "New order" };

async function Content() {
  return <NewOrderForm settings={await getSettings()} />;
}

export default function NewOrderPage() {
  return (
    <PageFrame
      title="New order"
      text="For customers who order by phone or in a WhatsApp chat. The stock goes down as with any other order."
      actions={
        <Link href={`${ADMIN_PATH}/orders`} className="btn btn-outline">
          <ArrowLeft aria-hidden className="size-4" />
          All orders
        </Link>
      }
    >
      <Content />
    </PageFrame>
  );
}
