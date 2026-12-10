import {
  Banknote,
  BarChart3,
  CreditCard,
  PackageOpen,
  PiggyBank,
  ShoppingBasket,
  Trophy,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PAYMENT_LABELS } from "@/components/shop-admin/badges";
import { DayBars } from "@/components/shop-admin/day-bars";
import { RangePicker } from "@/components/shop-admin/range-picker";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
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
import { listReportSales } from "@/services/shop";

export const metadata: Metadata = { title: "Reports · Multi-Tenant POS" };

export default function ReportsPage({ searchParams }: PageProps<"/shop/reports">) {
  return (
    <>
      <PageHeader
        eyebrow="Overview"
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
  const [sales] = await Promise.all([listReportSales(user.shop.id, range.from, range.to)]);

  const money = (n: number) => formatMoney(n);
  const s = summarize(sales);
  const days = byDay(sales, range.from, range.to);
  const products = topProducts(sales, 10);
  const cashiers = byCashier(sales);
  const payments = byPaymentMethod(sales);

  return (
    <div className="space-y-6">
      <RangePicker basePath="/shop/reports" range={range} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Net sales"
          value={money(s.netSales)}
          icon={Banknote}
          tone="brand"
          hint={`${s.salesCount} sales · after discounts, before tax`}
        />
        <StatCard
          label="Gross profit"
          value={money(s.profit)}
          icon={PiggyBank}
          tone="success"
          hint={s.margin === null ? "No sales" : `${(s.margin * 100).toFixed(1)}% margin`}
        />
        <StatCard
          label="Cost of goods sold"
          value={money(s.cost)}
          icon={PackageOpen}
          tone="warning"
          hint={`${s.itemsSold} items sold`}
        />
        <StatCard
          label="Average sale"
          value={money(s.averageSale)}
          icon={ShoppingBasket}
          tone="info"
          hint={s.voidedCount ? `${s.voidedCount} voided (excluded)` : "Before tax"}
        />
      </div>

      <Card>
        <CardHeader title="Summary" icon={BarChart3} description={range.label} />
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
              <div
                key={label}
                className={cn(
                  "flex justify-between rounded-md px-2 py-1.5",
                  label === "Gross profit" && "bg-emerald-50 font-semibold text-emerald-800",
                  (label === "Net sales" || label === "Total collected (incl. tax)") &&
                    "bg-slate-50 font-semibold",
                )}
              >
                <dt className={label === "Gross profit" ? "" : "text-slate-600"}>{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>

      {days.length <= 62 ? (
        <Card>
          <CardHeader title="By day" icon={BarChart3} description="Net sales per day" />
          <CardBody>
            <DayBars days={days} />
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top products" icon={Trophy} description="By net sales" />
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
                products.map((p, rank) => (
                  <tr key={p.productId ?? p.name}>
                    <TD>
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "w-5 text-center text-xs font-semibold",
                            rank < 3 ? "text-brand-600" : "text-slate-400",
                          )}
                        >
                          {rank + 1}
                        </span>
                        <Avatar name={p.name} size="sm" className="size-7 text-[10px]" />
                        {p.productId ? (
                          <Link
                            href={`/shop/products/${p.productId}`}
                            className="hover:text-brand-700 font-medium"
                          >
                            {p.name}
                          </Link>
                        ) : (
                          `${p.name} (deleted)`
                        )}
                      </span>
                    </TD>
                    <TD className="text-right">{p.quantity}</TD>
                    <TD className="text-right">{money(p.netSales)}</TD>
                    <TD
                      className={cn(
                        "text-right font-medium tabular-nums",
                        p.profit < 0 ? "text-rose-600" : "text-emerald-700",
                      )}
                    >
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
            <CardHeader title="By cashier" icon={Users} />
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
                      <TD>
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <Avatar name={c.name} size="sm" className="size-6 text-[10px]" />
                          {c.name}
                        </span>
                      </TD>
                      <TD className="text-right">{c.salesCount}</TD>
                      <TD className="text-right">{money(c.netSales)}</TD>
                    </tr>
                  ))
                )}
              </TBody>
            </Table>
          </Card>
          <Card>
            <CardHeader
              title="By payment method"
              icon={CreditCard}
              description="Totals include tax"
            />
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
