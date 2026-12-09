import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CloseShiftForm, OpenShiftForm } from "@/components/pos/shift-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { roundMoney } from "@/lib/pos/pricing";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { getPosContext, getShiftSummary, listMyShifts } from "@/services/pos";

export const metadata: Metadata = { title: "Shift · Multi-Tenant POS" };

export default function ShiftPage() {
  return (
    <>
      <PageHeader
        title="Shift"
        description="Open your cash drawer, follow your takings, and close with a cash count."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Shift />
      </Suspense>
    </>
  );
}

async function Shift() {
  const user = await requireShopRole(["cashier", "shop_admin"]);
  const [context, current, history] = await Promise.all([
    getPosContext(user),
    getShiftSummary(user),
    listMyShifts(user, 10),
  ]);
  const money = (n: number) => formatMoney(n, context.shop.currency);

  return (
    <div className="space-y-6">
      {current ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Opened"
              value={<span className="text-lg">{formatDateTime(current.shift.opened_at)}</span>}
            />
            <StatCard label="Opening cash" value={money(current.shift.opening_cash)} />
            <StatCard
              label="Sales this shift"
              value={current.salesCount}
              hint={current.voidedCount ? `${current.voidedCount} voided` : undefined}
            />
            <StatCard
              label="Expected in drawer"
              value={money(current.expectedCash)}
              hint="Opening cash + cash sales"
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Takings by payment method" />
              <CardBody>
                <dl className="space-y-1.5 text-sm">
                  {(["cash", "card", "mobile", "other"] as const).map((m) => (
                    <div key={m} className="flex justify-between">
                      <dt className="text-slate-600 capitalize">{m}</dt>
                      <dd className="tabular-nums">{money(current.byMethod[m])}</dd>
                    </div>
                  ))}
                </dl>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Close shift" />
              <CardBody>
                <CloseShiftForm
                  expectedCash={current.expectedCash}
                  currency={context.shop.currency}
                />
              </CardBody>
            </Card>
          </div>
        </>
      ) : (
        <Card className="max-w-md">
          <CardHeader title="No open shift" description="Open one to start selling." />
          <CardBody>
            <OpenShiftForm />
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Your recent shifts" />
        <Table>
          <THead>
            <tr>
              <TH>Opened</TH>
              <TH>Closed</TH>
              <TH className="text-right">Sales</TH>
              <TH className="text-right">Expected cash</TH>
              <TH className="text-right">Counted</TH>
              <TH className="text-right">Difference</TH>
            </tr>
          </THead>
          <TBody>
            {history.length === 0 ? (
              <EmptyRow colSpan={6}>No shifts yet.</EmptyRow>
            ) : (
              history.map(({ shift, salesCount, expectedCash }) => {
                const diff =
                  shift.closing_cash === null
                    ? null
                    : roundMoney(Number(shift.closing_cash) - expectedCash);
                return (
                  <tr key={shift.id}>
                    <TD className="whitespace-nowrap">{formatDateTime(shift.opened_at)}</TD>
                    <TD className="whitespace-nowrap">
                      {shift.status === "open" ? (
                        <Badge tone="info">Open</Badge>
                      ) : (
                        formatDateTime(shift.closed_at)
                      )}
                    </TD>
                    <TD className="text-right">{salesCount}</TD>
                    <TD className="text-right">{money(expectedCash)}</TD>
                    <TD className="text-right">
                      {shift.closing_cash === null ? "—" : money(shift.closing_cash)}
                    </TD>
                    <TD
                      className={`text-right font-medium ${diff === null || diff === 0 ? "" : diff > 0 ? "text-emerald-700" : "text-red-600"}`}
                    >
                      {diff === null
                        ? "—"
                        : diff === 0
                          ? "Balanced"
                          : `${diff > 0 ? "+" : "−"}${money(Math.abs(diff))}`}
                    </TD>
                  </tr>
                );
              })
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
