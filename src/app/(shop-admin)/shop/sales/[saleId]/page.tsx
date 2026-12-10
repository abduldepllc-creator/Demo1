import { Ban, CalendarClock, CreditCard, PiggyBank, ShoppingBag, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PaymentBadge, SaleStatusBadge } from "@/components/shop-admin/badges";
import { Avatar } from "@/components/ui/avatar";
import { VoidSaleForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getSaleDetail } from "@/services/shop";

export const metadata: Metadata = { title: "Sale · Multi-Tenant POS" };

export default function SalePage(props: PageProps<"/shop/sales/[saleId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Sale {...props} />
    </Suspense>
  );
}

async function Sale({ params }: PageProps<"/shop/sales/[saleId]">) {
  const user = await requireShopRole(["shop_admin"]);
  const { saleId } = await params;
  if (!isUuid(saleId)) notFound();
  const [detail] = await Promise.all([getSaleDetail(user.shop.id, saleId)]);
  if (!detail) notFound();

  const { sale, items } = detail;
  const money = (n: number) => formatMoney(n);
  const net = sale.subtotal - sale.discount_total;
  const cost = items.reduce((sum, i) => sum + i.unitCost * i.quantity, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/shop/sales", label: "Sales history" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Receipt {sale.receipt_number}
            <SaleStatusBadge status={sale.status} />
          </span>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: CalendarClock, label: "Date", value: formatDateTime(sale.created_at) },
          {
            icon: UserRound,
            label: "Cashier",
            value: (
              <span className="flex items-center gap-2">
                {detail.cashierName ? (
                  <Avatar name={detail.cashierName} size="sm" className="size-6 text-[10px]" />
                ) : null}
                {detail.cashierName ?? "Deleted user"}
              </span>
            ),
          },
          { icon: ShoppingBag, label: "Customer", value: detail.customerName ?? "Walk-in" },
          {
            icon: CreditCard,
            label: "Payment",
            value: <PaymentBadge method={sale.payment_method} />,
          },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label} className="flex items-start gap-3 px-4 py-3">
            <span className="rounded-lg bg-slate-100 p-2 text-slate-500">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-slate-500">{label}</p>
              <div className="mt-0.5 text-sm font-medium text-slate-900">{value}</div>
            </div>
          </Card>
        ))}
      </div>

      {sale.status === "voided" ? (
        <Alert tone="warning">
          Voided on {formatDateTime(sale.voided_at)} by {detail.voidedByName ?? "a deleted user"}: “
          {sale.void_reason}”. It is excluded from revenue and its stock was returned.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Items"
            icon={ShoppingBag}
            description={`${items.length} line${items.length === 1 ? "" : "s"}`}
          />
          <Table>
            <THead>
              <tr>
                <TH>Item</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Price</TH>
                <TH className="text-right">Discount</TH>
                <TH className="text-right">Tax</TH>
                <TH className="text-right">Line total</TH>
                <TH className="text-right">Profit</TH>
              </tr>
            </THead>
            <TBody>
              {items.map((i) => {
                const lineNet = i.unit_price * i.quantity - i.discount_amount;
                return (
                  <tr key={i.id}>
                    <TD>
                      {i.product_id ? (
                        <Link href={`/shop/products/${i.product_id}`} className="hover:underline">
                          {i.product_name}
                        </Link>
                      ) : (
                        i.product_name
                      )}
                    </TD>
                    <TD className="text-right">{i.quantity}</TD>
                    <TD className="text-right">{money(i.unit_price)}</TD>
                    <TD className="text-right">
                      {i.discount_amount ? `−${money(i.discount_amount)}` : "—"}
                    </TD>
                    <TD className="text-right text-slate-500">
                      {money(i.tax_amount)} <span className="text-xs">({i.tax_rate}%)</span>
                    </TD>
                    <TD className="text-right font-medium">{money(i.line_total)}</TD>
                    <TD className="text-right text-slate-600">
                      {money(lineNet - i.unitCost * i.quantity)}
                    </TD>
                  </tr>
                );
              })}
            </TBody>
          </Table>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Totals" />
            <CardBody>
              <dl className="space-y-1.5 text-sm">
                {[
                  ["Subtotal", money(sale.subtotal)],
                  ["Discounts", sale.discount_total ? `−${money(sale.discount_total)}` : money(0)],
                  ["Tax", money(sale.tax_total)],
                  ["Total", money(sale.total)],
                  ["Paid", money(sale.amount_paid)],
                  ["Change", money(sale.change_due)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className={`flex justify-between ${label === "Total" ? "border-t border-slate-200 pt-2 text-base font-semibold" : ""}`}
                  >
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="text-slate-900 tabular-nums">{value}</dd>
                  </div>
                ))}
                <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2.5 text-emerald-800 ring-1 ring-emerald-100 ring-inset">
                  <dt className="flex items-center gap-2 font-medium">
                    <PiggyBank className="size-4" aria-hidden /> Gross profit
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {money(net - cost)}
                    {net > 0 ? ` (${(((net - cost) / net) * 100).toFixed(1)}%)` : ""}
                  </dd>
                </div>
              </dl>
              {sale.notes ? (
                <p className="mt-3 text-sm text-slate-500">Note: {sale.notes}</p>
              ) : null}
            </CardBody>
          </Card>

          {sale.status === "completed" ? (
            <Card className="border-rose-200 bg-rose-50/30">
              <CardHeader title="Void sale" icon={Ban} />
              <CardBody>
                <VoidSaleForm saleId={sale.id} receiptNumber={sale.receipt_number} />
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
