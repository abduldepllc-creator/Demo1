import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Plus,
  ReceiptText,
  Store,
  TriangleAlert,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ActivityTable } from "@/components/super-admin/activity-table";
import { ShopsTable } from "@/components/super-admin/shops-table";
import { ShopStatusBadge } from "@/components/super-admin/status-badges";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { shopsNeedingAttention, totalRevenue } from "@/lib/platform/attention";
import { formatMoney, formatNumber } from "@/lib/utils/format";
import { listActivity, listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Platform dashboard · Multi-Tenant POS" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminDashboard />
    </Suspense>
  );
}

const viewAll = (href: string) => (
  <Link
    href={href}
    className="text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 text-sm font-medium"
  >
    View all <ArrowRight className="size-3.5" aria-hidden />
  </Link>
);

async function AdminDashboard() {
  const user = await requireRole(["super_admin"]);
  const [shops, activity] = await Promise.all([listShopStats(), listActivity({ pageSize: 6 })]);

  const active = shops.filter((s) => s.status === "active").length;
  const suspended = shops.length - active;
  const sales30d = shops.reduce((sum, s) => sum + s.salesCount30d, 0);
  const staff = shops.reduce((sum, s) => sum + s.staffCount, 0);
  const revenue = totalRevenue(shops);
  const attention = shopsNeedingAttention(shops);

  const maxRevenue = Math.max(0, ...shops.map((s) => s.revenue30d));
  const topShops = [...shops].sort((a, b) => b.revenue30d - a.revenue30d).slice(0, 5);

  const displayName = user.fullName || user.email;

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
            <p className="text-brand-100 text-sm font-medium">Platform dashboard</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Welcome back, {displayName}
            </h1>
            <p className="text-brand-100/90 mt-2 max-w-xl text-sm">
              {shops.length} shops on the platform · {active} active
              {attention.length ? ` · ${attention.length} need attention` : " · all healthy"}.
              Figures cover the last 30 days.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/shops"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/20"
            >
              <Store className="size-4" aria-hidden /> View shops
            </Link>
            <Link
              href="/admin/shops/new"
              className="text-brand-700 hover:bg-brand-50 inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold shadow-sm transition-colors"
            >
              <Plus className="size-4" aria-hidden /> New shop
            </Link>
          </div>
        </div>
      </section>

      {/* Key figures */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Shops"
          value={formatNumber(shops.length)}
          icon={Store}
          tone="brand"
          hint={
            <span>
              <span className="text-emerald-600">{active} active</span> ·{" "}
              <span className={suspended ? "text-rose-600" : ""}>{suspended} suspended</span>
            </span>
          }
        />
        <StatCard
          label="Revenue (30 days)"
          value={formatMoney(revenue)}
          icon={Banknote}
          tone="success"
          hint="Completed sales, all shops"
        />
        <StatCard
          label="Sales (30 days)"
          value={formatNumber(sales30d)}
          icon={ReceiptText}
          tone="info"
          hint="Completed receipts"
        />
        <StatCard
          label="Staff accounts"
          value={formatNumber(staff)}
          icon={Users}
          tone="warning"
          hint="Shop admins and cashiers"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Top shops by revenue"
            description="Last 30 days"
            action={viewAll("/admin/shops")}
          />
          <CardBody>
            {topShops.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No shops yet.</p>
            ) : (
              <ul className="space-y-4">
                {topShops.map((shop) => {
                  const max = maxRevenue;
                  const pct =
                    max > 0
                      ? Math.max((shop.revenue30d / max) * 100, shop.revenue30d > 0 ? 3 : 0)
                      : 0;
                  return (
                    <li key={shop.shopId} className="flex items-center gap-3">
                      <Avatar name={shop.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <Link
                            href={`/admin/shops/${shop.shopId}`}
                            className="hover:text-brand-700 truncate text-sm font-medium text-slate-800"
                          >
                            {shop.name}
                          </Link>
                          <span className="text-sm font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                            {formatMoney(shop.revenue30d)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-slate-100" aria-hidden>
                          <div
                            className="from-brand-400 to-brand-600 h-2 rounded-full bg-linear-to-r"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatNumber(shop.salesCount30d)} sales · {shop.planName ?? "No plan"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Needs attention"
            description="Billing and access issues"
            icon={TriangleAlert}
          />
          <CardBody className="space-y-3">
            {attention.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <span className="rounded-full bg-emerald-50 p-3 text-emerald-600">
                  <CheckCircle2 className="size-5" aria-hidden />
                </span>
                <p className="text-sm text-slate-500">Everything looks good.</p>
              </div>
            ) : (
              attention.map(({ shop, reasons }) => (
                <Link
                  key={shop.shopId}
                  href={`/admin/shops/${shop.shopId}`}
                  className="block rounded-xl border border-slate-200 p-3 transition-colors hover:border-amber-300 hover:bg-amber-50/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={shop.name} size="sm" />
                      <span className="truncate text-sm font-medium text-slate-900">
                        {shop.name}
                      </span>
                    </span>
                    <ShopStatusBadge status={shop.status} />
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {reasons.map((r) => (
                      <li
                        key={r}
                        className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset"
                      >
                        {r}
                      </li>
                    ))}
                  </ul>
                </Link>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Shops"
            description="Status, plan and 30-day figures"
            action={viewAll("/admin/shops")}
          />
          <ShopsTable shops={shops} compact />
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Recent activity" action={viewAll("/admin/activity")} />
          <ActivityTable entries={activity.entries} />
        </Card>
      </div>
    </div>
  );
}
