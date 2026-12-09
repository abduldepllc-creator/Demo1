import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PrintButton } from "@/components/pos/print-controls";
import { Receipt } from "@/components/pos/receipt";
import { requireShopRole } from "@/lib/auth/dal";
import { isUuid } from "@/lib/utils/ids";
import { getReceipt } from "@/services/pos";

export const metadata: Metadata = { title: "Receipt · Multi-Tenant POS" };

export default function ReceiptPage(props: PageProps<"/pos/receipts/[saleId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReceiptView {...props} />
    </Suspense>
  );
}

async function ReceiptView({ params, searchParams }: PageProps<"/pos/receipts/[saleId]">) {
  const user = await requireShopRole(["cashier", "shop_admin"]);
  const [{ saleId }, { print }] = await Promise.all([params, searchParams]);
  if (!isUuid(saleId)) notFound();
  // Cashiers only get their own receipts; anything else is a 404.
  const receipt = await getReceipt(user, saleId);
  if (!receipt) notFound();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/pos/receipts" className="text-sm text-slate-500 hover:underline">
          ← Recent receipts
        </Link>
        <div className="flex gap-2">
          <Link
            href="/pos/checkout"
            className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium hover:bg-slate-50"
          >
            New sale
          </Link>
          <PrintButton autoPrint={print === "1"} />
        </div>
      </div>
      <Receipt data={receipt} />
    </div>
  );
}
