import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { PAYMENT_LABELS, SaleStatusBadge } from "@/components/shop-admin/badges";
import { RangePicker } from "@/components/shop-admin/range-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { selectClass } from "@/components/ui/field";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { resolveRange } from "@/lib/shop/reports";
import { formatDateTime, formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getShop, listSales, listStaff } from "@/services/shop";

export const metadata: Metadata = { title: "Sales · Multi-Tenant POS" };
const PAGE_SIZE = 25;

export default function SalesPage({ searchParams }: PageProps<"/shop/sales">) {
  return (
    <>
      <PageHeader
        title="Sales"
        description="Every receipt, newest first. Open one to see its items or void it."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Sales searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Sales({ searchParams }: Pick<PageProps<"/shop/sales">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const params = await searchParams;
  const range = resolveRange({
    range: str(params.range) ?? "30d",
    from: str(params.from),
    to: str(params.to),
  });
  const cashierId = isUuid(params.cashier) ? params.cashier : undefined;
  const status =
    params.status === "completed" || params.status === "voided" ? params.status : undefined;
  const requestedPage = Number(str(params.page) ?? "1");
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [shop, staff, result] = await Promise.all([
    getShop(user.shop.id),
    listStaff(user.shop.id),
    listSales(user.shop.id, {
      from: range.from,
      to: range.to,
      cashierId,
      status,
      page,
      pageSize: PAGE_SIZE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  // Keep the current filters in every link.
  const filters: Record<string, string> = {};
  if (range.preset === "custom") Object.assign(filters, { from: range.fromKey, to: range.toKey });
  else filters.range = range.preset;
  if (cashierId) filters.cashier = cashierId;
  if (status) filters.status = status;
  const pageHref = (p: number) =>
    `/shop/sales?${new URLSearchParams({ ...filters, page: String(p) })}`;
  const keepForRange: Record<string, string> = {};
  if (cashierId) keepForRange.cashier = cashierId;
  if (status) keepForRange.status = status;

  return (
    <div className="space-y-4">
      <RangePicker basePath="/shop/sales" range={range} extra={keepForRange} />

      <form className="flex flex-wrap items-end gap-3" action="/shop/sales">
        {range.preset === "custom" ? (
          <>
            <input type="hidden" name="from" value={range.fromKey} />
            <input type="hidden" name="to" value={range.toKey} />
          </>
        ) : (
          <input type="hidden" name="range" value={range.preset} />
        )}
        <div className="w-56">
          <label htmlFor="cashier" className="mb-1.5 block text-sm font-medium text-slate-700">
            Cashier
          </label>
          <select
            id="cashier"
            name="cashier"
            defaultValue={cashierId ?? ""}
            className={selectClass}
          >
            <option value="">Everyone</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName || s.email}
              </option>
            ))}
          </select>
        </div>
        <div className="w-44">
          <label htmlFor="status" className="mb-1.5 block text-sm font-medium text-slate-700">
            Status
          </label>
          <select id="status" name="status" defaultValue={status ?? ""} className={selectClass}>
            <option value="">All</option>
            <option value="completed">Completed</option>
            <option value="voided">Voided</option>
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Receipt</TH>
              <TH>Date</TH>
              <TH>Cashier</TH>
              <TH>Customer</TH>
              <TH>Payment</TH>
              <TH>Status</TH>
              <TH className="text-right">Total</TH>
            </tr>
          </THead>
          <TBody>
            {result.rows.length === 0 ? (
              <EmptyRow colSpan={7}>No sales in this period.</EmptyRow>
            ) : (
              result.rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <TD>
                    <Link
                      href={`/shop/sales/${s.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {s.receipt_number}
                    </Link>
                  </TD>
                  <TD className="whitespace-nowrap text-slate-500">
                    {formatDateTime(s.created_at)}
                  </TD>
                  <TD>{s.cashierName ?? "—"}</TD>
                  <TD>{s.customerName ?? "—"}</TD>
                  <TD>{PAYMENT_LABELS[s.payment_method]}</TD>
                  <TD>
                    <SaleStatusBadge status={s.status} />
                  </TD>
                  <TD
                    className={`text-right font-medium ${s.status === "voided" ? "text-slate-400 line-through" : ""}`}
                  >
                    {formatMoney(s.total, shop.currency)}
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <p>
          {result.total} sale(s) · page {Math.min(page, totalPages)} of {totalPages}
        </p>
        <div className="flex gap-2">
          {page > 1 ? (
            <Link
              href={pageHref(page - 1)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
            >
              Previous
            </Link>
          ) : null}
          {page < totalPages ? (
            <Link
              href={pageHref(page + 1)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
            >
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
