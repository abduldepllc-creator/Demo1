import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PAYMENT_LABELS } from "@/components/shop-admin/badges";
import { DayBars } from "@/components/shop-admin/day-bars";
import { RangePicker } from "@/components/shop-admin/range-picker";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import {
  byCashier,
  byDay,
  byPaymentMethod,
  resolveRange,
  summarize,
  topProducts,
} from "@/lib/shop/reports";
import { formatMoney } from "@/lib/utils/format";
import { getShop, listReportSales } from "@/services/shop";

export const metadata: Metadata = { title: "Reports · Multi-Tenant POS" };

export default function ReportsPage({ searchParams }: PageProps<"/shop/reports">) {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Revenue and profit for any period. Profit uses the cost price at the time of each sale."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Reports({ searchParams }: Pick<PageProps<"/shop/reports">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const params = await searchParams;
  const range = resolveRange({
    range: str(params.range),
    from: str(params.from),
    to: str(params.to),
  });
  const [shop, sales] = await Promise.all([
    getShop(user.shop.id),
    listReportSales(user.shop.id, range.from, range.to),
  ]);

  const money = (n: number) => formatMoney(n, shop.currency);
  const s = summarize(sales);
  const days = byDay(sales, range.from, range.to);
  const products = topProducts(sales, 10);
  const cashiers = byCashier(sales);
  const payments = byPaymentMethod(sales);

  return (
    <div className="space-y-6">
      <RangePicker basePath="/shop/reports" range={range} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net sales"
          value={money(s.netSales)}
          hint={`${s.salesCount} sales · after discounts, before tax`}
        />
        <StatCard
          label="Gross profit"
          value={money(s.profit)}
          hint={s.margin === null ? "No sales" : `${(s.margin * 100).toFixed(1)}% margin`}
        />
        <StatCard
          label="Cost of goods sold"
          value={money(s.cost)}
          hint={`${s.itemsSold} items sold`}
        />
        <StatCard
          label="Average sale"
          value={money(s.averageSale)}
          hint={s.voidedCount ? `${s.voidedCount} voided (excluded)` : "Before tax"}
        />
      </div>

      <Card>
        <CardHeader title="Summary" description={range.label} />
        <CardBody>
          <dl className="grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
            {[
              ["Gross sales", money(s.grossSales)],
              ["Discounts given", `−${money(s.discounts)}`],
              ["Net sales", money(s.netSales)],
              ["Cost of goods sold", `−${money(s.cost)}`],
              ["Gross profit", money(s.profit)],
              ["Tax collected", money(s.tax)],
              ["Total collected (incl. tax)", money(s.totalCollected)],
              ["Voided sales", String(s.voidedCount)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between border-b border-slate-100 py-1">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-medium text-slate-900 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>

      {days.length <= 62 ? (
        <Card>
          <CardHeader title="By day" />
          <CardBody>
            <DayBars days={days} currency={shop.currency} />
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top products" description="By net sales" />
          <Table>
            <THead>
              <tr>
                <TH>Product</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Net sales</TH>
                <TH className="text-right">Profit</TH>
              </tr>
            </THead>
            <TBody>
              {products.length === 0 ? (
                <EmptyRow colSpan={4}>No sales in this period.</EmptyRow>
              ) : (
                products.map((p) => (
                  <tr key={p.productId ?? p.name}>
                    <TD>
                      {p.productId ? (
                        <Link href={`/shop/products/${p.productId}`} className="hover:underline">
                          {p.name}
                        </Link>
                      ) : (
                        `${p.name} (deleted)`
                      )}
                    </TD>
                    <TD className="text-right">{p.quantity}</TD>
                    <TD className="text-right">{money(p.netSales)}</TD>
                    <TD className={`text-right ${p.profit < 0 ? "text-red-600" : ""}`}>
                      {money(p.profit)}
                    </TD>
                  </tr>
                ))
              )}
            </TBody>
          </Table>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="By cashier" />
            <Table>
              <THead>
                <tr>
                  <TH>Cashier</TH>
                  <TH className="text-right">Sales</TH>
                  <TH className="text-right">Net sales</TH>
                </tr>
              </THead>
              <TBody>
                {cashiers.length === 0 ? (
                  <EmptyRow colSpan={3}>No sales in this period.</EmptyRow>
                ) : (
                  cashiers.map((c) => (
                    <tr key={c.cashierId ?? "unknown"}>
                      <TD>{c.name}</TD>
                      <TD className="text-right">{c.salesCount}</TD>
                      <TD className="text-right">{money(c.netSales)}</TD>
                    </tr>
                  ))
                )}
              </TBody>
            </Table>
          </Card>
          <Card>
            <CardHeader title="By payment method" description="Totals include tax" />
            <Table>
              <THead>
                <tr>
                  <TH>Method</TH>
                  <TH className="text-right">Sales</TH>
                  <TH className="text-right">Collected</TH>
                </tr>
              </THead>
              <TBody>
                {payments.length === 0 ? (
                  <EmptyRow colSpan={3}>No sales in this period.</EmptyRow>
                ) : (
                  payments.map((p) => (
                    <tr key={p.method}>
                      <TD>{PAYMENT_LABELS[p.method]}</TD>
                      <TD className="text-right">{p.salesCount}</TD>
                      <TD className="text-right">{money(p.total)}</TD>
                    </tr>
                  ))
                )}
              </TBody>
            </Table>
          </Card>
        </div>
      </div>
    </div>
  );
}
