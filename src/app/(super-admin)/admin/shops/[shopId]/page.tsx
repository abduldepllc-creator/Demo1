import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { DeleteShopForm, ShopStatusForm } from "@/components/super-admin/shop-access-forms";
import { ShopStatusBadge, SubscriptionStatusBadge } from "@/components/super-admin/status-badges";
import { SubscriptionForm } from "@/components/super-admin/subscription-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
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
import { getShopDetail, listActivity, listPlans } from "@/services/platform";
import { ActivityTable } from "@/components/super-admin/activity-table";

export const metadata: Metadata = { title: "Shop · Multi-Tenant POS" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  if (!UUID.test(shopId)) notFound();

  const [detail, plans, activity] = await Promise.all([
    getShopDetail(shopId),
    listPlans(),
    listActivity({ shopId, pageSize: 5 }),
  ]);
  if (!detail) notFound();

  const { shop, subscription, plan, staff, stats } = detail;
  const planOptions = plans.map((p) => ({ id: p.id, name: p.name, priceMonthly: p.price_monthly }));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/shops" className="text-sm text-slate-500 hover:underline">
          ← All shops
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{shop.name}</h1>
          <ShopStatusBadge status={shop.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {shop.slug} · created {formatDate(shop.created_at)}
        </p>
      </div>

      {created ? (
        <Alert tone="info">
          Shop created. The owner can now sign in with the email and password you set.
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Revenue (30 days)" value={formatMoney(stats.revenue30d, shop.currency)} />
        <StatCard label="Sales (30 days)" value={formatNumber(stats.salesCount30d)} />
        <StatCard label="Products" value={formatNumber(stats.productCount)} />
        <StatCard
          label="Last sale"
          value={<span className="text-lg">{formatDate(stats.lastSaleAt)}</span>}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Subscription"
            description={
              subscription ? (
                <span className="inline-flex items-center gap-2">
                  {plan?.name ?? "Unknown plan"} ·{" "}
                  <SubscriptionStatusBadge status={subscription.status} />· period{" "}
                  {formatBillingDate(subscription.current_period_start)} –{" "}
                  {formatBillingDate(subscription.current_period_end)}
                </span>
              ) : (
                "No subscription"
              )
            }
          />
          <CardBody>
            {subscription ? (
              <SubscriptionForm
                shopId={shop.id}
                plans={planOptions}
                current={{
                  planId: subscription.plan_id,
                  status: subscription.status,
                  periodEnd: toDateInputValue(subscription.current_period_end),
                }}
              />
            ) : (
              <p className="text-sm text-slate-500">This shop has no subscription record.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Shop details" />
          <CardBody>
            <dl className="space-y-2 text-sm">
              {[
                ["Email", shop.email ?? "—"],
                ["Phone", shop.phone ?? "—"],
                ["Address", shop.address ?? "—"],
                ["Currency", shop.currency],
                ["Default tax", `${shop.tax_rate}%`],
                ["Receipt prefix", `${shop.receipt_prefix}-…`],
                ["Receipts issued", formatNumber(shop.next_receipt_number - 1)],
                ["Last updated", formatDateTime(shop.updated_at)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="text-right text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Staff"
          description="Shop Admins manage their own cashiers from their dashboard."
        />
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Email</TH>
              <TH>Role</TH>
              <TH>Status</TH>
            </tr>
          </THead>
          <TBody>
            {staff.length === 0 ? (
              <EmptyRow colSpan={4}>No staff accounts.</EmptyRow>
            ) : (
              staff.map((member) => (
                <tr key={member.id}>
                  <TD className="font-medium text-slate-900">{member.fullName || "—"}</TD>
                  <TD>{member.email}</TD>
                  <TD>{ROLE_LABELS[member.role]}</TD>
                  <TD>
                    {member.isActive ? (
                      <Badge tone="success">Active</Badge>
                    ) : (
                      <Badge>Deactivated</Badge>
                    )}
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>

      <Card>
        <CardHeader
          title="Recent activity"
          action={
            <Link
              href={`/admin/activity?shop=${shop.id}`}
              className="text-sm text-slate-600 hover:underline"
            >
              View all
            </Link>
          }
        />
        <ActivityTable entries={activity.entries} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className={shop.status === "active" ? "border-amber-200" : "border-emerald-200"}>
          <CardHeader title={shop.status === "active" ? "Suspend shop" : "Reactivate shop"} />
          <CardBody>
            {/* key: remount when the status flips so the form switches action cleanly */}
            <ShopStatusForm key={shop.status} shopId={shop.id} status={shop.status} />
          </CardBody>
        </Card>
        <Card className="border-red-200">
          <CardHeader title="Delete shop" />
          <CardBody>
            <DeleteShopForm shopId={shop.id} slug={shop.slug} />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
