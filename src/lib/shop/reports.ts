/**
 * Sales report calculations: pure functions, shared by mock and Supabase
 * mode, so both always produce the same numbers.
 *
 * Definitions (tax-exclusive pricing, like create_sale()):
 *   gross sales  = Σ unit price × quantity
 *   net sales    = gross sales − discounts          (the shop's revenue)
 *   tax          = collected for the tax authority  (not revenue)
 *   cost         = Σ unit cost × quantity, cost snapshotted at the time of sale
 *   gross profit = net sales − cost
 *   margin       = gross profit ÷ net sales
 * Voided sales are excluded from every figure (and counted separately).
 */
import type { PaymentMethod, SaleStatus } from "@/types/models";

export type ReportSaleItem = {
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  tax: number;
  unitCost: number;
};

export type ReportSale = {
  id: string;
  createdAt: string;
  status: SaleStatus;
  paymentMethod: PaymentMethod;
  cashierId: string | null;
  cashierName: string | null;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  items: ReportSaleItem[];
};

export type SalesSummary = {
  salesCount: number;
  voidedCount: number;
  itemsSold: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  tax: number;
  totalCollected: number;
  cost: number;
  profit: number;
  /** null when there were no net sales */
  margin: number | null;
  averageSale: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const completed = (sales: ReportSale[]) => sales.filter((s) => s.status === "completed");
const itemCost = (i: ReportSaleItem) => i.unitCost * i.quantity;
const itemNet = (i: ReportSaleItem) => i.unitPrice * i.quantity - i.discount;

export function summarize(sales: ReportSale[]): SalesSummary {
  const done = completed(sales);
  const items = done.flatMap((s) => s.items);
  const grossSales = round2(done.reduce((sum, s) => sum + s.subtotal, 0));
  const discounts = round2(done.reduce((sum, s) => sum + s.discountTotal, 0));
  const netSales = round2(grossSales - discounts);
  const cost = round2(items.reduce((sum, i) => sum + itemCost(i), 0));
  const profit = round2(netSales - cost);

  return {
    salesCount: done.length,
    voidedCount: sales.length - done.length,
    itemsSold: Math.round(items.reduce((sum, i) => sum + i.quantity, 0) * 1000) / 1000,
    grossSales,
    discounts,
    netSales,
    tax: round2(done.reduce((sum, s) => sum + s.taxTotal, 0)),
    totalCollected: round2(done.reduce((sum, s) => sum + s.total, 0)),
    cost,
    profit,
    margin: netSales > 0 ? profit / netSales : null,
    averageSale: done.length ? round2(netSales / done.length) : 0,
  };
}

/** Local calendar day "YYYY-MM-DD" of a timestamp (server time zone). */
export function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type DayRow = { day: string; salesCount: number; netSales: number; profit: number };

/** One row per day from `from` to `to` (inclusive), including days with no sales. */
export function byDay(sales: ReportSale[], from: Date, to: Date): DayRow[] {
  const rows = new Map<string, DayRow>();
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    const day = localDayKey(d);
    rows.set(day, { day, salesCount: 0, netSales: 0, profit: 0 });
  }
  for (const sale of completed(sales)) {
    const row = rows.get(localDayKey(new Date(sale.createdAt)));
    if (!row) continue;
    const net = sale.subtotal - sale.discountTotal;
    row.salesCount += 1;
    row.netSales = round2(row.netSales + net);
    row.profit = round2(row.profit + net - sale.items.reduce((s, i) => s + itemCost(i), 0));
  }
  return [...rows.values()];
}

export type ProductRow = {
  productId: string | null;
  name: string;
  quantity: number;
  netSales: number;
  profit: number;
};

export function topProducts(sales: ReportSale[], limit = 10): ProductRow[] {
  const rows = new Map<string, ProductRow>();
  for (const item of completed(sales).flatMap((s) => s.items)) {
    const key = item.productId ?? `deleted:${item.productName}`;
    const row = rows.get(key) ?? {
      productId: item.productId,
      name: item.productName,
      quantity: 0,
      netSales: 0,
      profit: 0,
    };
    row.quantity = Math.round((row.quantity + item.quantity) * 1000) / 1000;
    row.netSales = round2(row.netSales + itemNet(item));
    row.profit = round2(row.profit + itemNet(item) - itemCost(item));
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.netSales - a.netSales).slice(0, limit);
}

export type CashierRow = {
  cashierId: string | null;
  name: string;
  salesCount: number;
  netSales: number;
};

export function byCashier(sales: ReportSale[]): CashierRow[] {
  const rows = new Map<string, CashierRow>();
  for (const sale of completed(sales)) {
    const key = sale.cashierId ?? "unknown";
    const row = rows.get(key) ?? {
      cashierId: sale.cashierId,
      name: sale.cashierName ?? "Deleted user",
      salesCount: 0,
      netSales: 0,
    };
    row.salesCount += 1;
    row.netSales = round2(row.netSales + sale.subtotal - sale.discountTotal);
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.netSales - a.netSales);
}

export type PaymentRow = { method: PaymentMethod; salesCount: number; total: number };

export function byPaymentMethod(sales: ReportSale[]): PaymentRow[] {
  const rows = new Map<PaymentMethod, PaymentRow>();
  for (const sale of completed(sales)) {
    const row = rows.get(sale.paymentMethod) ?? {
      method: sale.paymentMethod,
      salesCount: 0,
      total: 0,
    };
    row.salesCount += 1;
    row.total = round2(row.total + sale.total);
    rows.set(sale.paymentMethod, row);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}

// ---------------------------------------------------------------------------
// Date ranges (server time zone)
// ---------------------------------------------------------------------------
export const RANGE_PRESETS = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
} as const;
export type RangePreset = keyof typeof RANGE_PRESETS;

export type DateRange = {
  /** start of the first day, local time */
  from: Date;
  /** end of the last day (23:59:59.999), local time */
  to: Date;
  fromKey: string;
  toKey: string;
  label: string;
  preset: RangePreset | "custom";
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const parseDayKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) || localDayKey(date) !== key ? null : date;
};

/**
 * Resolves ?range=7d or ?from=YYYY-MM-DD&to=YYYY-MM-DD into a date range.
 * Invalid or reversed custom dates fall back to the last 7 days. Custom ranges
 * are capped at 366 days.
 */
export function resolveRange(
  params: { range?: string; from?: string; to?: string },
  now: Date = new Date(),
): DateRange {
  const make = (from: Date, to: Date, preset: DateRange["preset"]): DateRange => ({
    from: startOfDay(from),
    to: endOfDay(to),
    fromKey: localDayKey(from),
    toKey: localDayKey(to),
    label:
      preset === "custom" ? `${localDayKey(from)} – ${localDayKey(to)}` : RANGE_PRESETS[preset],
    preset,
  });

  if (params.from && params.to) {
    const from = parseDayKey(params.from);
    const to = parseDayKey(params.to);
    const days = from && to ? (to.getTime() - from.getTime()) / 864e5 : -1;
    if (from && to && days >= 0 && days <= 366) return make(from, to, "custom");
  }

  const today = startOfDay(now);
  const daysAgo = (n: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);

  switch (params.range) {
    case "today":
      return make(today, today, "today");
    case "yesterday":
      return make(daysAgo(1), daysAgo(1), "yesterday");
    case "30d":
      return make(daysAgo(29), today, "30d");
    case "month":
      return make(new Date(today.getFullYear(), today.getMonth(), 1), today, "month");
    default:
      return make(daysAgo(6), today, "7d");
  }
}
