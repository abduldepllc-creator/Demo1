import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  MonitorSmartphone,
  PackagePlus,
  PiggyBank,
  ReceiptText,
  ShoppingBasket,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { DayBars } from "@/components/shop-admin/day-bars";
import { PaymentBadge, SaleStatusBadge } from "@/components/shop-admin/badges";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { byDay, resolveRange, summarize } from "@/lib/shop/reports";
import { cn } from "@/lib/utils/cn";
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

/** "▲ 12% vs yesterday" in green, "▼ 5%" in red. */
function Trend({ today, yesterday }: { today: number; yesterday: number }): ReactNode {
  if (yesterday === 0) return today > 0 ? "No sales yesterday" : "Same as yesterday";
  const pct = ((today - yesterday) / yesterday) * 100;
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium",
        up ? "text-emerald-600" : "text-rose-600",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {Math.abs(pct).toFixed(0)}% <span className="font-normal text-slate-500">vs yesterday</span>
    </span>
  );
}

const linkTo = (href: string, text: string) => (
  <Link
    href={href}
    className="text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 text-sm font-medium"
  >
    {text} <ArrowRight className="size-3.5" aria-hidden />
  </Link>
);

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
  const money = (n: number) => formatMoney(n);

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <section className="from-brand-600 via-brand-700 to-brand-900 shadow-brand-900/20 relative overflow-hidden rounded-2xl bg-linear-to-br px-6 py-7 text-white shadow-lg sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-brand-100 text-sm font-medium">{shop.name}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Good to see you, {user.fullName.split(" ")[0] || "there"}
            </h1>
            <p className="text-brand-100/90 mt-2 max-w-xl text-sm">
              Today: {t.salesCount} sale{t.salesCount === 1 ? "" : "s"} · {money(t.netSales)} net
              {lowStock.length
                ? ` · ${lowStock.length} product${lowStock.length === 1 ? "" : "s"} low on stock`
                : " · stock looks healthy"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/shop/products/new"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/20"
            >
              <PackagePlus className="size-4" aria-hidden /> Add product
            </Link>
            <Link
              href="/pos/checkout"
              className="text-brand-700 hover:bg-brand-50 inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold shadow-sm transition-colors"
            >
              <MonitorSmartphone className="size-4" aria-hidden /> Open POS
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Net sales today"
          value={money(t.netSales)}
          icon={Banknote}
          tone="brand"
          hint={<Trend today={t.netSales} yesterday={y.netSales} />}
        />
        <StatCard
          label="Gross profit today"
          value={money(t.profit)}
          icon={PiggyBank}
          tone="success"
          hint={t.margin === null ? "No sales yet" : `${(t.margin * 100).toFixed(1)}% margin`}
        />
        <StatCard
          label="Sales today"
          value={t.salesCount}
          icon={ReceiptText}
          tone="info"
          hint={`${t.itemsSold} items sold`}
        />
        <StatCard
          label="Average sale"
          value={money(t.averageSale)}
          icon={ShoppingBasket}
          tone="warning"
          hint={t.voidedCount ? `${t.voidedCount} voided today` : "Before tax"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Last 7 days"
            description="Net sales per day (after discounts, before tax)"
            action={linkTo("/shop/reports", "Full report")}
          />
          <CardBody>
            <DayBars days={byDay(weekSales, week.from, week.to)} />
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Low stock"
            description={
              lowStock.length ? `${lowStock.length} product(s) need restocking` : "Stock levels"
            }
            action={linkTo("/shop/inventory", "Inventory")}
          />
          {lowStock.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <span className="rounded-full bg-emerald-50 p-3 text-emerald-600">
                <CheckCircle2 className="size-5" aria-hidden />
              </span>
              <p className="text-sm text-slate-500">All products are above their alert level.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStock.slice(0, 6).map((p) => {
                const pct =
                  p.low_stock_threshold > 0
                    ? Math.min((Math.max(p.stock_quantity, 0) / p.low_stock_threshold) * 100, 100)
                    : 0;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/shop/products/${p.id}`}
                      className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50"
                    >
                      <Avatar name={p.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-800">
                            {p.name}
                          </span>
                          <span
                            className={cn(
                              "text-xs font-semibold whitespace-nowrap",
                              p.stock_quantity <= 0 ? "text-rose-600" : "text-amber-700",
                            )}
                          >
                            {p.stock_quantity <= 0
                              ? "Out of stock"
                              : `${p.stock_quantity} ${p.unit} left`}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden>
                          <div
                            className={cn(
                              "h-1.5 rounded-full",
                              p.stock_quantity <= 0 ? "bg-rose-500" : "bg-amber-400",
                            )}
                            style={{ width: `${Math.max(pct, p.stock_quantity > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Latest sales" action={linkTo("/shop/sales", "All sales")} />
        {recent.rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No sales yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.rows.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/shop/sales/${s.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <ReceiptText className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">
                      {s.receipt_number}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {formatDateTime(s.created_at)} · {s.cashierName ?? "—"}
                    </span>
                  </span>
                  <PaymentBadge method={s.payment_method} />
                  <SaleStatusBadge status={s.status} />
                  <span
                    className={cn(
                      "w-24 text-right text-sm font-semibold tabular-nums",
                      s.status === "voided" ? "text-slate-400 line-through" : "text-slate-900",
                    )}
                  >
                    {money(s.total)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
