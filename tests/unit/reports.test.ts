import { beforeEach, describe, expect, it } from "vitest";
import { resetMockStore } from "@/lib/mock/store";
import {
  byCashier,
  byDay,
  byPaymentMethod,
  resolveRange,
  summarize,
  topProducts,
  type ReportSale,
} from "@/lib/shop/reports";
import { listReportSales } from "@/services/shop/mock";

const sale = (overrides: Partial<ReportSale>): ReportSale => ({
  id: crypto.randomUUID(),
  createdAt: "2026-12-10T10:00:00+05:00",
  status: "completed",
  paymentMethod: "cash",
  cashierId: "c1",
  cashierName: "Sam",
  subtotal: 10,
  discountTotal: 0,
  taxTotal: 0.5,
  total: 10.5,
  items: [
    {
      productId: "p1",
      productName: "Milk",
      quantity: 2,
      unitPrice: 5,
      discount: 0,
      tax: 0.5,
      unitCost: 3,
    },
  ],
  ...overrides,
});

describe("summarize", () => {
  it("computes net sales, cost, profit and margin; excludes voided sales", () => {
    const sales = [
      sale({}),
      sale({
        subtotal: 20,
        discountTotal: 2,
        taxTotal: 0.9,
        total: 18.9,
        paymentMethod: "card",
        items: [
          {
            productId: "p2",
            productName: "Cheese",
            quantity: 1,
            unitPrice: 20,
            discount: 2,
            tax: 0.9,
            unitCost: 12,
          },
        ],
      }),
      sale({ status: "voided", subtotal: 100, total: 105 }),
    ];
    const s = summarize(sales);
    expect(s.salesCount).toBe(2);
    expect(s.voidedCount).toBe(1);
    expect(s.grossSales).toBe(30);
    expect(s.discounts).toBe(2);
    expect(s.netSales).toBe(28);
    expect(s.cost).toBe(18); // 2×3 + 1×12
    expect(s.profit).toBe(10);
    expect(s.margin).toBeCloseTo(10 / 28);
    expect(s.tax).toBe(1.4);
    expect(s.totalCollected).toBe(29.4);
    expect(s.averageSale).toBe(14);
    expect(s.itemsSold).toBe(3);
  });

  it("no sales → zeroes and a null margin", () => {
    expect(summarize([])).toMatchObject({
      salesCount: 0,
      netSales: 0,
      margin: null,
      averageSale: 0,
    });
  });
});

describe("breakdowns", () => {
  const sales = [
    sale({}),
    sale({
      cashierId: "c2",
      cashierName: "Priya",
      paymentMethod: "card",
      createdAt: "2026-12-08T09:00:00+05:00",
    }),
    sale({ cashierId: null, cashierName: null, status: "voided" }),
  ];

  it("byDay fills days without sales and skips voided", () => {
    const days = byDay(
      sales,
      new Date("2026-12-07T00:00:00+05:00"),
      new Date("2026-12-10T23:59:59.999+05:00"),
    );
    expect(days.map((d) => [d.day, d.salesCount, d.netSales, d.profit])).toEqual([
      ["2026-12-07", 0, 0, 0],
      ["2026-12-08", 1, 10, 4],
      ["2026-12-09", 0, 0, 0],
      ["2026-12-10", 1, 10, 4],
    ]);
  });

  it("topProducts groups by product", () => {
    expect(topProducts(sales)).toEqual([
      { productId: "p1", name: "Milk", quantity: 4, netSales: 20, profit: 8 },
    ]);
  });

  it("byCashier and byPaymentMethod", () => {
    expect(byCashier(sales).map((c) => [c.name, c.salesCount])).toEqual([
      ["Sam", 1],
      ["Priya", 1],
    ]);
    expect(byPaymentMethod(sales)).toEqual([
      { method: "cash", salesCount: 1, total: 10.5 },
      { method: "card", salesCount: 1, total: 10.5 },
    ]);
  });
});

describe("resolveRange", () => {
  const now = new Date("2026-12-10T15:30:00+05:00"); // 10 Dec 2026, 3:30 PM in Pakistan

  it("presets", () => {
    expect(resolveRange({ range: "today" }, now)).toMatchObject({
      fromKey: "2026-12-10",
      toKey: "2026-12-10",
    });
    expect(resolveRange({ range: "yesterday" }, now)).toMatchObject({
      fromKey: "2026-12-09",
      toKey: "2026-12-09",
    });
    expect(resolveRange({ range: "7d" }, now)).toMatchObject({
      fromKey: "2026-12-04",
      toKey: "2026-12-10",
    });
    expect(resolveRange({ range: "30d" }, now)).toMatchObject({
      fromKey: "2026-11-11",
      toKey: "2026-12-10",
    });
    expect(resolveRange({ range: "month" }, now)).toMatchObject({
      fromKey: "2026-12-01",
      toKey: "2026-12-10",
    });
  });

  it("range covers whole Pakistani days (00:00–23:59:59.999 in Karachi)", () => {
    const r = resolveRange({ range: "today" }, now);
    expect(r.from.toISOString()).toBe("2026-12-09T19:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-10T18:59:59.999Z");
  });

  it("just after midnight in Pakistan it is already the next day (UTC still says the 10th)", () => {
    const lateNight = new Date("2026-12-11T00:30:00+05:00"); // = 2026-12-10T19:30Z
    expect(resolveRange({ range: "today" }, lateNight)).toMatchObject({
      fromKey: "2026-12-11",
      toKey: "2026-12-11",
    });
    expect(resolveRange({ range: "yesterday" }, lateNight).fromKey).toBe("2026-12-10");
  });

  it("a sale at 11:30 PM in Pakistan counts on that Pakistani day", () => {
    const late = sale({ createdAt: "2026-12-09T23:30:00+05:00" }); // 18:30Z
    const days = byDay(
      [late],
      new Date("2026-12-09T00:00:00+05:00"),
      new Date("2026-12-10T23:59:59.999+05:00"),
    );
    expect(days.map((d) => [d.day, d.salesCount])).toEqual([
      ["2026-12-09", 1],
      ["2026-12-10", 0],
    ]);
  });

  it("this month starts on the 1st; month and year boundaries roll over", () => {
    const newYear = new Date("2027-01-01T09:00:00+05:00");
    expect(resolveRange({ range: "month" }, newYear)).toMatchObject({
      fromKey: "2027-01-01",
      toKey: "2027-01-01",
    });
    expect(resolveRange({ range: "7d" }, newYear).fromKey).toBe("2026-12-26");
  });

  it("custom dates; invalid, reversed or too long ranges fall back to 7 days", () => {
    expect(resolveRange({ from: "2026-01-01", to: "2026-01-31" }, now)).toMatchObject({
      preset: "custom",
      fromKey: "2026-01-01",
      toKey: "2026-01-31",
    });
    for (const bad of [
      { from: "2026-02-30", to: "2026-03-01" },
      { from: "2026-03-01", to: "2026-02-01" },
      { from: "2020-01-01", to: "2026-01-01" },
      { from: "nonsense", to: "2026-01-01" },
    ]) {
      expect(resolveRange(bad, now).preset).toBe("7d");
    }
  });
});

describe("reports on the seeded shop", () => {
  beforeEach(() => resetMockStore());

  it("Green Valley's last 30 days match the database figures", async () => {
    const range = resolveRange({ range: "30d" });
    const sales = await listReportSales(
      "20000000-0000-4000-8000-000000000001",
      range.from,
      range.to,
    );
    const s = summarize(sales);
    // Same totals as get_platform_stats() / scripts/db/check.mjs
    expect(s.salesCount).toBe(5);
    expect(s.totalCollected).toBe(5912.9);
    expect(s.voidedCount).toBe(1);
    expect(s.profit).toBeGreaterThan(0);
    expect(s.profit).toBeLessThan(s.netSales);
  });
});
