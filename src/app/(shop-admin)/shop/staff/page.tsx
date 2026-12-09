import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CreateCashierForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { ROLE_LABELS } from "@/constants/roles";
import { requireShopRole } from "@/lib/auth/dal";
import { getPlanUsage, listStaff } from "@/services/shop";

export const metadata: Metadata = { title: "Staff · Multi-Tenant POS" };

export default function StaffPage({ searchParams }: PageProps<"/shop/staff">) {
  return (
    <>
      <PageHeader
        title="Staff"
        description="Cashier accounts for the till. Cashiers only see the POS: never costs, profits or settings."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Staff searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Staff({ searchParams }: Pick<PageProps<"/shop/staff">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const [{ deleted }, staff, usage] = await Promise.all([
    searchParams,
    listStaff(user.shop.id),
    getPlanUsage(user.shop.id),
  ]);
  const atLimit = usage.maxCashiers !== null && usage.cashierCount >= usage.maxCashiers;

  return (
    <div className="space-y-6">
      {deleted ? <Alert tone="info">Cashier account deleted.</Alert> : null}
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Email</TH>
              <TH>Role</TH>
              <TH className="text-right">Max discount</TH>
              <TH>Status</TH>
              <TH>
                <span className="sr-only">Manage</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {staff.length === 0 ? (
              <EmptyRow colSpan={6}>No staff yet.</EmptyRow>
            ) : (
              staff.map((s) => (
                <tr key={s.id}>
                  <TD className="font-medium text-slate-900">
                    {s.fullName || "—"}
                    {s.id === user.id ? (
                      <span className="text-xs text-slate-500"> (you)</span>
                    ) : null}
                  </TD>
                  <TD>{s.email}</TD>
                  <TD>{ROLE_LABELS[s.role]}</TD>
                  <TD className="text-right">
                    {s.role === "cashier" ? `${s.maxDiscountPercent}%` : "Any"}
                  </TD>
                  <TD>
                    {s.isActive ? <Badge tone="success">Active</Badge> : <Badge>Deactivated</Badge>}
                  </TD>
                  <TD className="text-right">
                    {s.role === "cashier" ? (
                      <Link
                        href={`/shop/staff/${s.id}`}
                        className="text-sm font-medium text-slate-700 hover:underline"
                      >
                        Manage
                      </Link>
                    ) : null}
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>

      <Card className="max-w-3xl">
        <CardHeader
          title="Add a cashier"
          description={
            usage.maxCashiers === null
              ? `${usage.cashierCount} cashier(s) · unlimited on your ${usage.planName} plan`
              : `${usage.cashierCount} of ${usage.maxCashiers} cashiers used on your ${usage.planName} plan`
          }
        />
        <CardBody>
          <CreateCashierForm
            disabledReason={
              atLimit
                ? `You have reached the cashier limit of your ${usage.planName} plan. Ask the platform to upgrade, or delete an unused cashier.`
                : undefined
            }
          />
        </CardBody>
      </Card>
    </div>
  );
}
