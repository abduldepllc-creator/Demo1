import { ChevronRight, Percent, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CreateCashierForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ROLE_LABELS } from "@/constants/roles";
import { requireShopRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { getPlanUsage, listStaff } from "@/services/shop";

export const metadata: Metadata = { title: "Staff · Multi-Tenant POS" };

export default function StaffPage({ searchParams }: PageProps<"/shop/staff">) {
  return (
    <>
      <PageHeader
        eyebrow="Team"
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
      {deleted ? <Alert tone="success">Cashier account deleted.</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="team-title" className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Users className="size-4 text-slate-400" aria-hidden />
            <h2 id="team-title" className="text-base font-semibold text-slate-900">
              Your team · {staff.length}
            </h2>
          </div>
          {staff.length === 0 ? (
            <Card className="px-6 py-12 text-center text-sm text-slate-500">No staff yet.</Card>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {staff.map((s) => {
                const name = s.fullName || s.email;
                const body = (
                  <>
                    <div className="flex items-start gap-3">
                      <Avatar name={name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">
                          {s.fullName || "—"}
                          {s.id === user.id ? (
                            <span className="text-xs font-normal text-slate-500"> (you)</span>
                          ) : null}
                        </p>
                        <p className="truncate text-xs text-slate-500">{s.email}</p>
                      </div>
                      {s.role === "cashier" ? (
                        <ChevronRight
                          className="mt-1 size-4 text-slate-300 group-hover:text-slate-500"
                          aria-hidden
                        />
                      ) : null}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Badge tone={s.role === "shop_admin" ? "brand" : "neutral"}>
                        {ROLE_LABELS[s.role]}
                      </Badge>
                      {s.isActive ? (
                        <Badge tone="success" dot>
                          Active
                        </Badge>
                      ) : (
                        <Badge tone="danger" dot>
                          Deactivated
                        </Badge>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500">
                        <Percent className="size-3" aria-hidden />
                        {s.role === "cashier"
                          ? `Max ${s.maxDiscountPercent}% discount`
                          : "Any discount"}
                      </span>
                    </div>
                  </>
                );
                return (
                  <li key={s.id}>
                    {s.role === "cashier" ? (
                      <Link
                        href={`/shop/staff/${s.id}`}
                        className={cn(
                          "group hover:border-brand-200 block h-full rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors hover:shadow-md",
                          !s.isActive && "opacity-75",
                        )}
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="border-brand-100 bg-brand-50/40 h-full rounded-xl border p-4 shadow-sm">
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Card className="lg:self-start">
          <CardHeader
            title="Add a cashier"
            icon={UserPlus}
            description={
              usage.maxCashiers === null
                ? `${usage.cashierCount} cashier(s) · unlimited on your ${usage.planName} plan`
                : `${usage.cashierCount} of ${usage.maxCashiers} cashiers used on your ${usage.planName} plan`
            }
          />
          {usage.maxCashiers !== null ? (
            <div className="px-5 pt-4" aria-hidden>
              <div className="h-1.5 rounded-full bg-slate-100">
                <div
                  className={cn("h-1.5 rounded-full", atLimit ? "bg-amber-500" : "bg-brand-500")}
                  style={{
                    width: `${Math.min((usage.cashierCount / Math.max(usage.maxCashiers, 1)) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>
          ) : null}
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
    </div>
  );
}
