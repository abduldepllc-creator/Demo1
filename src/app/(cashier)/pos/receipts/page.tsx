import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { getPosContext, listRecentReceipts } from "@/services/pos";

export const metadata: Metadata = { title: "Receipts · Multi-Tenant POS" };

export default function ReceiptsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Receipts />
    </Suspense>
  );
}

const PAYMENT: Record<string, { label: string; tone: BadgeTone }> = {
  cash: { label: "Cash", tone: "success" },
  card: { label: "Card", tone: "brand" },
  mobile: { label: "Mobile", tone: "info" },
  other: { label: "Other", tone: "neutral" },
};

async function Receipts() {
  const user = await requireShopRole(["cashier", "shop_admin"]);
  // getPosContext also checks the cashier is still active.
  const [, receipts] = await Promise.all([getPosContext(user), listRecentReceipts(user, 50)]);

  return (
    <>
      <PageHeader
        title="Receipts"
        description={
          user.role === "cashier"
            ? "Your last 50 sales. Open one to view or reprint it."
            : "The shop's last 50 sales. Open one to view or reprint it."
        }
      />
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Receipt</TH>
              <TH>Time</TH>
              {user.role === "shop_admin" ? <TH>Cashier</TH> : null}
              <TH className="text-right">Items</TH>
              <TH>Payment</TH>
              <TH className="text-right">Total</TH>
            </tr>
          </THead>
          <TBody>
            {receipts.length === 0 ? (
              <EmptyRow colSpan={6}>No sales yet.</EmptyRow>
            ) : (
              receipts.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-slate-50">
                  <TD>
                    <Link
                      href={`/pos/receipts/${r.id}`}
                      className="hover:text-brand-700 inline-flex items-center gap-2 font-medium text-slate-900"
                    >
                      <span className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                        <ReceiptText className="size-4" aria-hidden />
                      </span>
                      {r.receipt_number}
                    </Link>
                    {r.status === "voided" ? (
                      <Badge tone="danger" className="ml-2">
                        Voided
                      </Badge>
                    ) : null}
                  </TD>
                  <TD className="whitespace-nowrap text-slate-500">
                    {formatDateTime(r.created_at)}
                  </TD>
                  {user.role === "shop_admin" ? <TD>{r.cashierName ?? "—"}</TD> : null}
                  <TD className="text-right">{r.itemCount}</TD>
                  <TD>
                    <Badge tone={PAYMENT[r.payment_method]?.tone ?? "neutral"}>
                      {PAYMENT[r.payment_method]?.label ?? r.payment_method}
                    </Badge>
                  </TD>
                  <TD
                    className={`text-right font-semibold tabular-nums ${r.status === "voided" ? "text-slate-400 line-through" : "text-slate-900"}`}
                  >
                    {formatMoney(r.total)}
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
