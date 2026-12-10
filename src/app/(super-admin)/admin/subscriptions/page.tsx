import { AlarmClock, Banknote, Check, ChevronRight, Hourglass, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ShopStatusBadge, SubscriptionStatusBadge } from "@/components/super-admin/status-badges";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/dal";
import { shopsNeedingAttention } from "@/lib/platform/attention";
import { cn } from "@/lib/utils/cn";
import { formatBillingDate, formatMoney } from "@/lib/utils/format";
import { listPlans, listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Subscriptions · Multi-Tenant POS" };

export default function SubscriptionsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Billing"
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
  const trialing = shops.filter((s) => s.subscriptionStatus === "trialing").length;
  const atRisk = shops.filter(
    (s) => s.subscriptionStatus === "past_due" || s.subscriptionStatus === "expired",
  ).length;
  const shopsOn = (name: string) => shops.filter((s) => s.planName === name);
  const mostUsed = [...plans].sort((a, b) => shopsOn(b.name).length - shopsOn(a.name).length)[0]
    ?.id;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Monthly recurring revenue"
          value={formatMoney(mrr)}
          icon={Banknote}
          tone="success"
          hint={`${paying.length} paying shop${paying.length === 1 ? "" : "s"} (status Active)`}
        />
        <StatCard
          label="On trial"
          value={trialing}
          icon={Hourglass}
          tone="info"
          hint="Will convert or expire"
        />
        <StatCard
          label="Past due / expired"
          value={atRisk}
          icon={atRisk ? TriangleAlert : AlarmClock}
          tone={atRisk ? "danger" : "neutral"}
          hint={atRisk ? "Follow up or suspend" : "Nothing overdue"}
        />
      </div>

      <section aria-labelledby="plans-title">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 id="plans-title" className="text-base font-semibold text-slate-900">
            Plans
          </h2>
          <p className="text-xs text-slate-500">Monthly prices in Pakistani rupees (PKR)</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const onPlan = shopsOn(plan.name);
            const featured = plan.id === mostUsed && onPlan.length > 0;
            const planMrr =
              onPlan.filter((s) => s.subscriptionStatus === "active").length * plan.price_monthly;
            return (
              <Card
                key={plan.id}
                className={cn(
                  "relative p-5",
                  featured && "border-brand-300 ring-brand-500/15 ring-2",
                )}
              >
                {featured ? (
                  <span className="bg-brand-600 absolute -top-2.5 left-5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white">
                    Most used
                  </span>
                ) : null}
                <p className="font-semibold text-slate-900">{plan.name}</p>
                <p className="mt-0.5 min-h-10 text-sm text-slate-500">{plan.description}</p>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {formatMoney(plan.price_monthly)}
                  <span className="text-sm font-normal text-slate-500"> /month</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  {[
                    plan.max_cashiers === null
                      ? "Unlimited cashiers"
                      : `Up to ${plan.max_cashiers} cashiers`,
                    plan.max_products === null
                      ? "Unlimited products"
                      : `Up to ${plan.max_products.toLocaleString("en-US")} products`,
                  ].map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <Check className="size-4 text-emerald-500" aria-hidden /> {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                  <span className="text-slate-500">
                    <span className="font-semibold text-slate-900">{onPlan.length}</span> shop
                    {onPlan.length === 1 ? "" : "s"}
                  </span>
                  <span className="text-slate-500">
                    <span className="font-semibold text-slate-900">{formatMoney(planMrr)}</span> MRR
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <Card>
        <CardHeader
          title="Shop subscriptions"
          description="Open a shop to change its plan, status or period"
        />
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
                <tr key={shop.shopId} className="group hover:bg-slate-50/80">
                  <TD>
                    <span className="flex items-center gap-2.5 font-medium whitespace-nowrap text-slate-900">
                      <Avatar name={shop.name} size="sm" />
                      {shop.name}
                    </span>
                  </TD>
                  <TD>{shop.planName ?? "—"}</TD>
                  <TD>
                    <SubscriptionStatusBadge status={shop.subscriptionStatus} />
                  </TD>
                  <TD className="whitespace-nowrap">{formatBillingDate(shop.periodEnd)}</TD>
                  <TD>
                    <ShopStatusBadge status={shop.status} />
                  </TD>
                  <TD>
                    <div className="flex flex-wrap gap-1">
                      {(attention.get(shop.shopId) ?? []).map((reason) => (
                        <span
                          key={reason}
                          className="rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-200 ring-inset"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </TD>
                  <TD className="text-right">
                    <Link
                      href={`/admin/shops/${shop.shopId}`}
                      className="text-brand-600 hover:text-brand-700 inline-flex items-center gap-0.5 text-sm font-medium whitespace-nowrap"
                    >
                      Manage <ChevronRight className="size-4" aria-hidden />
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
