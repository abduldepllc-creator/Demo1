import {
  ArrowRight,
  Banknote,
  CalendarClock,
  Clock,
  Coins,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Percent,
  Phone,
  ReceiptText,
  Store,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ActivityTable } from "@/components/super-admin/activity-table";
import { OwnerPasswordReset } from "@/components/super-admin/owner-password-reset";
import { ShopAccessActions } from "@/components/super-admin/shop-access-forms";
import { ShopStatusBadge, SubscriptionStatusBadge } from "@/components/super-admin/status-badges";
import { SubscriptionForm } from "@/components/super-admin/subscription-form";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { ROLE_LABELS } from "@/constants/roles";
import { requireRole } from "@/lib/auth/dal";
import {
  formatBillingDate,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  toDateInputValue,
} from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getShopDetail, listActivity, listPlans } from "@/services/platform";

export const metadata: Metadata = { title: "Shop · Multi-Tenant POS" };

export default function ShopDetailPage(props: PageProps<"/admin/shops/[shopId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShopDetail {...props} />
    </Suspense>
  );
}

async function ShopDetail({ params, searchParams }: PageProps<"/admin/shops/[shopId]">) {
  await requireRole(["super_admin"]);
  const [{ shopId }, { created }] = await Promise.all([params, searchParams]);
  if (!isUuid(shopId)) notFound();

  const [detail, plans, activity] = await Promise.all([
    getShopDetail(shopId),
    listPlans(),
    listActivity({ shopId, pageSize: 5 }),
  ]);
  if (!detail) notFound();

  const { shop, subscription, plan, staff, stats } = detail;
  const planOptions = plans.map((p) => ({ id: p.id, name: p.name, priceMonthly: p.price_monthly }));

  const details = [
    { icon: Mail, label: "Email", value: shop.email ?? "—" },
    { icon: Phone, label: "Phone", value: shop.phone ?? "—" },
    { icon: MapPin, label: "Address", value: shop.address ?? "—" },
    { icon: Coins, label: "Currency", value: shop.currency },
    { icon: Percent, label: "Default tax", value: `${shop.tax_rate}%` },
    {
      icon: ReceiptText,
      label: "Receipts",
      value: `${shop.receipt_prefix}-… · ${formatNumber(shop.next_receipt_number - 1)} issued`,
    },
    { icon: Clock, label: "Last updated", value: formatDateTime(shop.updated_at) },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/admin/shops"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowRight className="size-4 rotate-180" aria-hidden /> All shops
      </Link>

      {/* Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={shop.name} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                  {shop.name}
                </h1>
                <ShopStatusBadge status={shop.status} />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {shop.slug} · {plan?.name ?? "No plan"} plan · created {formatDate(shop.created_at)}
              </p>
            </div>
          </div>
          <ShopAccessActions
            shop={{
              id: shop.id,
              name: shop.name,
              slug: shop.slug,
              status: shop.status,
              staffCount: staff.length,
              productCount: stats.productCount,
              salesCount: stats.salesCount30d,
            }}
          />
        </div>
      </Card>

      {created ? (
        <Alert tone="success">
          Shop created. The owner can now sign in with the email and password you set.
        </Alert>
      ) : null}
      {shop.status === "suspended" ? (
        <Alert tone="warning">
          This shop is suspended: none of its {staff.length} users can sign in or sell until it is
          reactivated.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue (30 days)"
          value={formatMoney(stats.revenue30d)}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label="Sales (30 days)"
          value={formatNumber(stats.salesCount30d)}
          icon={ReceiptText}
          tone="info"
        />
        <StatCard
          label="Products"
          value={formatNumber(stats.productCount)}
          icon={Package}
          tone="brand"
        />
        <StatCard
          label="Last sale"
          value={<span className="text-lg">{formatDate(stats.lastSaleAt)}</span>}
          icon={CalendarClock}
          tone="neutral"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Subscription"
            icon={CreditCard}
            description="Plan, billing status and period"
          />
          <CardBody className="space-y-5">
            {subscription ? (
              <>
                <dl className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 ring-inset">
                    <dt className="text-xs text-slate-500">Plan</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {plan?.name ?? "Unknown plan"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 ring-inset">
                    <dt className="text-xs text-slate-500">Status</dt>
                    <dd className="mt-1">
                      <SubscriptionStatusBadge status={subscription.status} />
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 ring-inset">
                    <dt className="text-xs text-slate-500">Current period</dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">
                      {formatBillingDate(subscription.current_period_start)} –{" "}
                      {formatBillingDate(subscription.current_period_end)}
                    </dd>
                  </div>
                </dl>
                <SubscriptionForm
                  shopId={shop.id}
                  plans={planOptions}
                  current={{
                    planId: subscription.plan_id,
                    status: subscription.status,
                    periodEnd: toDateInputValue(subscription.current_period_end),
                  }}
                />
              </>
            ) : (
              <p className="text-sm text-slate-500">This shop has no subscription record.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Shop details" icon={Store} />
          <CardBody>
            <dl className="space-y-3 text-sm">
              {details.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                  <dt className="sr-only">{label}</dt>
                  <dd className="min-w-0 text-slate-700">
                    <span className="block text-xs text-slate-400">{label}</span>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Staff"
            icon={Users}
            description="Shop Admins manage their own cashiers. Reset an owner's password here if they forget it."
          />
          {staff.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No staff accounts.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {staff.map((member) => (
                <li key={member.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={member.fullName || member.email} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {member.fullName || "—"}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                  <Badge tone={member.role === "shop_admin" ? "brand" : "neutral"}>
                    {ROLE_LABELS[member.role]}
                  </Badge>
                  {member.isActive ? null : <Badge tone="danger">Deactivated</Badge>}
                  {member.role === "shop_admin" ? (
                    <OwnerPasswordReset
                      shopId={shop.id}
                      owner={{
                        id: member.id,
                        name: member.fullName || member.email,
                        email: member.email,
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            action={
              <Link
                href={`/admin/activity?shop=${shop.id}`}
                className="text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 text-sm font-medium"
              >
                View all <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <ActivityTable entries={activity.entries} />
        </Card>
      </div>
    </div>
  );
}
