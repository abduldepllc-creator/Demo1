import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ShopStatusBadge, SubscriptionStatusBadge } from "@/components/super-admin/status-badges";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/dal";
import { shopsNeedingAttention } from "@/lib/platform/attention";
import { formatBillingDate, formatMoney } from "@/lib/utils/format";
import { listPlans, listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Subscriptions · Multi-Tenant POS" };

export default function SubscriptionsPage() {
  return (
    <>
      <PageHeader
        title="Subscriptions"
        description="Plans and the billing state of every shop. Open a shop to change its subscription."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Subscriptions />
      </Suspense>
    </>
  );
}

async function Subscriptions() {
  await requireRole(["super_admin"]);
  const [plans, shops] = await Promise.all([listPlans(), listShopStats()]);

  const attention = new Map(shopsNeedingAttention(shops).map((a) => [a.shop.shopId, a.reasons]));
  const planPrice = new Map(plans.map((p) => [p.name, p.price_monthly]));
  const paying = shops.filter((s) => s.subscriptionStatus === "active");
  const mrr = paying.reduce((sum, s) => sum + (planPrice.get(s.planName ?? "") ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Monthly recurring revenue"
          value={formatMoney(mrr, "USD")}
          hint={`${paying.length} paying shop${paying.length === 1 ? "" : "s"} (status Active)`}
        />
        <StatCard
          label="On trial"
          value={shops.filter((s) => s.subscriptionStatus === "trialing").length}
        />
        <StatCard
          label="Past due / expired"
          value={
            shops.filter(
              (s) => s.subscriptionStatus === "past_due" || s.subscriptionStatus === "expired",
            ).length
          }
        />
      </div>

      <Card>
        <CardHeader
          title="Plans"
          description="Plan prices are in the platform's billing currency (USD)."
        />
        <Table>
          <THead>
            <tr>
              <TH>Plan</TH>
              <TH className="text-right">Price / month</TH>
              <TH className="text-right">Max cashiers</TH>
              <TH className="text-right">Max products</TH>
              <TH className="text-right">Shops</TH>
            </tr>
          </THead>
          <TBody>
            {plans.map((plan) => (
              <tr key={plan.id}>
                <TD>
                  <p className="font-medium text-slate-900">{plan.name}</p>
                  <p className="text-xs text-slate-500">{plan.description}</p>
                </TD>
                <TD className="text-right">{formatMoney(plan.price_monthly, "USD")}</TD>
                <TD className="text-right">{plan.max_cashiers ?? "Unlimited"}</TD>
                <TD className="text-right">{plan.max_products ?? "Unlimited"}</TD>
                <TD className="text-right">
                  {shops.filter((s) => s.planName === plan.name).length}
                </TD>
              </tr>
            ))}
          </TBody>
        </Table>
      </Card>

      <Card>
        <CardHeader title="Shop subscriptions" />
        <Table>
          <THead>
            <tr>
              <TH>Shop</TH>
              <TH>Plan</TH>
              <TH>Status</TH>
              <TH>Period ends</TH>
              <TH>Shop access</TH>
              <TH>Notes</TH>
              <TH className="text-right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {shops.length === 0 ? (
              <EmptyRow colSpan={7}>No shops yet.</EmptyRow>
            ) : (
              shops.map((shop) => (
                <tr key={shop.shopId}>
                  <TD className="font-medium text-slate-900">{shop.name}</TD>
                  <TD>{shop.planName ?? "—"}</TD>
                  <TD>
                    <SubscriptionStatusBadge status={shop.subscriptionStatus} />
                  </TD>
                  <TD>{formatBillingDate(shop.periodEnd)}</TD>
                  <TD>
                    <ShopStatusBadge status={shop.status} />
                  </TD>
                  <TD className="text-xs text-amber-800">
                    {(attention.get(shop.shopId) ?? []).join(" · ")}
                  </TD>
                  <TD className="text-right">
                    <Link
                      href={`/admin/shops/${shop.shopId}`}
                      className="text-sm font-medium text-slate-700 hover:underline"
                    >
                      Manage
                    </Link>
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
