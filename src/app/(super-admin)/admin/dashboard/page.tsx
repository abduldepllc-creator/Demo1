import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ActivityTable } from "@/components/super-admin/activity-table";
import { ShopsTable } from "@/components/super-admin/shops-table";
import { ShopStatusBadge } from "@/components/super-admin/status-badges";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { revenueByCurrency, shopsNeedingAttention } from "@/lib/platform/attention";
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

async function AdminDashboard() {
  const user = await requireRole(["super_admin"]);
  const [shops, activity] = await Promise.all([listShopStats(), listActivity({ pageSize: 6 })]);

  const active = shops.filter((s) => s.status === "active").length;
  const suspended = shops.length - active;
  const sales30d = shops.reduce((sum, s) => sum + s.salesCount30d, 0);
  const staff = shops.reduce((sum, s) => sum + s.staffCount, 0);
  const revenue = revenueByCurrency(shops);
  const attention = shopsNeedingAttention(shops);

  return (
    <>
      <PageHeader
        title="Platform dashboard"
        description={`Welcome back, ${user.fullName || user.email}. Figures cover the last 30 days.`}
        actions={
          <Link
            href="/admin/shops/new"
            className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            New shop
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Shops"
          value={formatNumber(shops.length)}
          hint={`${active} active · ${suspended} suspended`}
        />
        <StatCard
          label="Revenue (30 days)"
          value={
            revenue.length === 0
              ? formatMoney(0, "USD")
              : formatMoney(revenue[0].amount, revenue[0].currency)
          }
          hint={
            revenue.length > 1
              ? `+ ${revenue
                  .slice(1)
                  .map((r) => formatMoney(r.amount, r.currency))
                  .join(", ")}`
              : "Completed sales, all shops"
          }
        />
        <StatCard
          label="Sales (30 days)"
          value={formatNumber(sales30d)}
          hint="Completed receipts"
        />
        <StatCard
          label="Staff accounts"
          value={formatNumber(staff)}
          hint="Shop admins and cashiers"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Shops"
            action={
              <Link href="/admin/shops" className="text-sm text-slate-600 hover:underline">
                View all
              </Link>
            }
          />
          <ShopsTable shops={shops} compact />
        </Card>

        <Card>
          <CardHeader title="Needs attention" description="Billing and access issues" />
          <CardBody className="space-y-3">
            {attention.length === 0 ? (
              <p className="text-sm text-slate-500">Everything looks good.</p>
            ) : (
              attention.map(({ shop, reasons }) => (
                <div key={shop.shopId} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/shops/${shop.shopId}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {shop.name}
                    </Link>
                    <ShopStatusBadge status={shop.status} />
                  </div>
                  <ul className="mt-1 text-xs text-amber-800">
                    {reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent activity"
          action={
            <Link href="/admin/activity" className="text-sm text-slate-600 hover:underline">
              View all
            </Link>
          }
        />
        <ActivityTable entries={activity.entries} />
      </Card>
    </>
  );
}
