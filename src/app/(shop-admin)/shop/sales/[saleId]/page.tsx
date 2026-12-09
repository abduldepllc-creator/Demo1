import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PAYMENT_LABELS, SaleStatusBadge } from "@/components/shop-admin/badges";
import { VoidSaleForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getSaleDetail, getShop } from "@/services/shop";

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
  const [shop, detail] = await Promise.all([
    getShop(user.shop.id),
    getSaleDetail(user.shop.id, saleId),
  ]);
  if (!detail) notFound();

  const { sale, items } = detail;
  const money = (n: number) => formatMoney(n, shop.currency);
  const net = sale.subtotal - sale.discount_total;
  const cost = items.reduce((sum, i) => sum + i.unitCost * i.quantity, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/shop/sales" className="text-sm text-slate-500 hover:underline">
          ← All sales
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Receipt {sale.receipt_number}
          </h1>
          <SaleStatusBadge status={sale.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {formatDateTime(sale.created_at)} · {detail.cashierName ?? "Deleted user"} ·{" "}
          {PAYMENT_LABELS[sale.payment_method]}
          {detail.customerName ? ` · ${detail.customerName}` : ""}
        </p>
      </div>

      {sale.status === "voided" ? (
        <Alert tone="warning">
          Voided on {formatDateTime(sale.voided_at)} by {detail.voidedByName ?? "a deleted user"}: “
          {sale.void_reason}”. It is excluded from revenue and its stock was returned.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Items" />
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
                    className={`flex justify-between ${label === "Total" ? "border-t border-slate-200 pt-1.5 font-semibold" : ""}`}
                  >
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="text-slate-900 tabular-nums">{value}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-emerald-800">
                  <dt>Gross profit</dt>
                  <dd className="tabular-nums">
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
            <Card className="border-red-200">
              <CardHeader title="Void sale" />
              <CardBody>
                <VoidSaleForm saleId={sale.id} />
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
