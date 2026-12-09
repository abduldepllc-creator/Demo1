import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { DayBars } from "@/components/shop-admin/day-bars";
import { SaleStatusBadge, StockBadge } from "@/components/shop-admin/badges";
import { linkButtonClass } from "@/components/ui/button";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { byDay, resolveRange, summarize } from "@/lib/shop/reports";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { getShop, listProducts, listReportSales, listSales } from "@/services/shop";

export const metadata: Metadata = { title: "Shop dashboard · Multi-Tenant POS" };

export default function ShopDashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShopDashboard />
    </Suspense>
  );
}

function change(today: number, yesterday: number): string {
  if (yesterday === 0) return today > 0 ? "No sales yesterday" : "Same as yesterday";
  const pct = ((today - yesterday) / yesterday) * 100;
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(0)}% vs yesterday`;
}

async function ShopDashboard() {
  const user = await requireShopRole(["shop_admin"]);
  const shopId = user.shop.id;
  const week = resolveRange({ range: "7d" });
  const today = resolveRange({ range: "today" });
  const yesterday = resolveRange({ range: "yesterday" });

  const [shop, weekSales, lowStock, recent] = await Promise.all([
    getShop(shopId),
    listReportSales(shopId, week.from, week.to),
    listProducts(shopId, { lowStockOnly: true }),
    listSales(shopId, { pageSize: 6 }),
  ]);

  const inRange = (r: typeof today) =>
    weekSales.filter((s) => {
      const t = Date.parse(s.createdAt);
      return t >= r.from.getTime() && t <= r.to.getTime();
    });
  const t = summarize(inRange(today));
  const y = summarize(inRange(yesterday));
  const money = (n: number) => formatMoney(n, shop.currency);

  return (
    <>
      <PageHeader
        title={`Good to see you, ${user.fullName.split(" ")[0] || "there"}`}
        description={`${shop.name} · today at a glance`}
        actions={
          <>
            <Link href="/shop/products/new" className={linkButtonClass.secondary}>
              Add product
            </Link>
            <Link href="/pos/checkout" className={linkButtonClass.primary}>
              Open POS
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net sales today"
          value={money(t.netSales)}
          hint={change(t.netSales, y.netSales)}
        />
        <StatCard
          label="Gross profit today"
          value={money(t.profit)}
          hint={t.margin === null ? "No sales yet" : `${(t.margin * 100).toFixed(1)}% margin`}
        />
        <StatCard label="Sales today" value={t.salesCount} hint={`${t.itemsSold} items sold`} />
        <StatCard
          label="Average sale"
          value={money(t.averageSale)}
          hint={t.voidedCount ? `${t.voidedCount} voided today` : "Before tax"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Last 7 days"
            description="Net sales per day (after discounts, before tax)"
            action={
              <Link href="/shop/reports" className="text-sm text-slate-600 hover:underline">
                Full report
              </Link>
            }
          />
          <CardBody>
            <DayBars days={byDay(weekSales, week.from, week.to)} currency={shop.currency} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Low stock"
            description={
              lowStock.length ? `${lowStock.length} product(s) need restocking` : undefined
            }
            action={
              <Link href="/shop/inventory" className="text-sm text-slate-600 hover:underline">
                Inventory
              </Link>
            }
          />
          <CardBody className="space-y-2">
            {lowStock.length === 0 ? (
              <p className="text-sm text-slate-500">All products are above their alert level.</p>
            ) : (
              lowStock.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link
                    href={`/shop/products/${p.id}`}
                    className="truncate text-slate-900 hover:underline"
                  >
                    {p.name}
                  </Link>
                  <StockBadge
                    trackStock={p.track_stock}
                    stock={p.stock_quantity}
                    threshold={p.low_stock_threshold}
                    unit={p.unit}
                  />
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Latest sales"
          action={
            <Link href="/shop/sales" className="text-sm text-slate-600 hover:underline">
              All sales
            </Link>
          }
        />
        <Table>
          <THead>
            <tr>
              <TH>Receipt</TH>
              <TH>Time</TH>
              <TH>Cashier</TH>
              <TH>Status</TH>
              <TH className="text-right">Total</TH>
            </tr>
          </THead>
          <TBody>
            {recent.rows.length === 0 ? (
              <EmptyRow colSpan={5}>No sales yet.</EmptyRow>
            ) : (
              recent.rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <TD>
                    <Link
                      href={`/shop/sales/${s.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {s.receipt_number}
                    </Link>
                  </TD>
                  <TD className="text-slate-500">{formatDateTime(s.created_at)}</TD>
                  <TD>{s.cashierName ?? "—"}</TD>
                  <TD>
                    <SaleStatusBadge status={s.status} />
                  </TD>
                  <TD className="text-right font-medium">{money(s.total)}</TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
