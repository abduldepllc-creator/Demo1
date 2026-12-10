import {
  Banknote,
  CircleEllipsis,
  Clock,
  CreditCard,
  History,
  ReceiptText,
  Smartphone,
  Calculator,
  PiggyBank,
  Wallet,
} from "lucide-react";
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

const METHODS = [
  { key: "cash", label: "Cash", icon: Banknote, bar: "bg-emerald-500" },
  { key: "card", label: "Card", icon: CreditCard, bar: "bg-brand-500" },
  { key: "mobile", label: "Mobile", icon: Smartphone, bar: "bg-sky-500" },
  { key: "other", label: "Other", icon: CircleEllipsis, bar: "bg-slate-400" },
] as const;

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
  // getPosContext also checks the cashier is still active.
  const [, current, history] = await Promise.all([
    getPosContext(user),
    getShiftSummary(user),
    listMyShifts(user, 10),
  ]);
  const money = (n: number) => formatMoney(n);
  const takings = current
    ? roundMoney(METHODS.reduce((s, m) => s + current.byMethod[m.key], 0))
    : 0;

  return (
    <div className="space-y-6">
      {current ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Opened"
              icon={Clock}
              tone="neutral"
              value={<span className="text-lg">{formatDateTime(current.shift.opened_at)}</span>}
              hint={
                <Badge tone="success" dot>
                  Shift open
                </Badge>
              }
            />
            <StatCard
              label="Opening cash"
              icon={Wallet}
              tone="info"
              value={money(current.shift.opening_cash)}
            />
            <StatCard
              label="Sales this shift"
              icon={ReceiptText}
              tone="brand"
              value={current.salesCount}
              hint={current.voidedCount ? `${current.voidedCount} voided` : undefined}
            />
            <StatCard
              label="Expected in drawer"
              icon={PiggyBank}
              tone="success"
              value={money(current.expectedCash)}
              hint="Opening cash + cash sales"
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader icon={Banknote} title="Takings by payment method" />
              <CardBody>
                <dl className="space-y-3 text-sm">
                  {METHODS.map(({ key, label, icon: Icon, bar }) => {
                    const amount = current.byMethod[key];
                    const share = takings > 0 ? (amount / takings) * 100 : 0;
                    return (
                      <div key={key}>
                        <div className="flex items-center justify-between">
                          <dt className="flex items-center gap-2 text-slate-600">
                            <Icon className="size-4 text-slate-400" aria-hidden />
                            {label}
                          </dt>
                          <dd className="font-medium text-slate-900 tabular-nums">
                            {money(amount)}
                          </dd>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden>
                          <div
                            className={`h-1.5 rounded-full ${bar}`}
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex justify-between border-t border-slate-100 pt-3 font-semibold text-slate-900">
                    <dt>Total takings</dt>
                    <dd className="tabular-nums">{money(takings)}</dd>
                  </div>
                </dl>
              </CardBody>
            </Card>
            <Card>
              <CardHeader
                icon={Calculator}
                title="Close shift"
                description="Count the drawer, enter the total and close."
              />
              <CardBody>
                <CloseShiftForm expectedCash={current.expectedCash} />
              </CardBody>
            </Card>
          </div>
        </>
      ) : (
        <Card className="max-w-md">
          <CardHeader
            icon={Wallet}
            title="No open shift"
            description="Open one to start selling."
          />
          <CardBody>
            <OpenShiftForm />
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader icon={History} title="Your recent shifts" />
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
