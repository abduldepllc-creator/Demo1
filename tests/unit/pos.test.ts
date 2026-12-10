import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Next.js request APIs (for the action tests at the bottom) --------------
let sessionToken: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "pos_session" && sessionToken ? { name, value: sessionToken } : undefined,
    set: () => {},
    delete: () => {},
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/cache", () => ({ io: async () => {}, revalidatePath: () => {}, refresh: () => {} }));
// -----------------------------------------------------------------------------

import { completeSaleAction } from "@/actions/cashier/pos";
import { signMockSession } from "@/lib/auth/mock-session";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import { priceLine, sumLines } from "@/lib/pos/pricing";
import * as pos from "@/services/pos/mock";
import type { PosUser, SaleRequest } from "@/services/pos/types";
import type { AppRole } from "@/types/models";

const GV = "20000000-0000-4000-8000-000000000001";
const CMH = "20000000-0000-4000-8000-000000000002";
const SAM: PosUser = {
  id: "30000000-0000-4000-8000-000000000012",
  role: "cashier",
  shop: { id: GV },
}; // 10%, shift closed
const PRIYA: PosUser = {
  id: "30000000-0000-4000-8000-000000000013",
  role: "cashier",
  shop: { id: GV },
}; // 5%, shift open
const GINA: PosUser = {
  id: "30000000-0000-4000-8000-000000000011",
  role: "shop_admin",
  shop: { id: GV },
};
const MILK = "50000000-0000-4000-8000-000000000104"; // Rs 280, 18% tax
const WATER = "50000000-0000-4000-8000-000000000110"; // Rs 70, 0% tax
const BANANAS = "50000000-0000-4000-8000-000000000101"; // Rs 200 / kg
const CHOCOLATE = "50000000-0000-4000-8000-000000000113"; // 0 in stock
const CMH_CHARGER = "50000000-0000-4000-8000-000000000203";
const JOHN = "60000000-0000-4000-8000-000000000101";
const ALEX_CMH = "60000000-0000-4000-8000-000000000201";

const sale = (items: SaleRequest["items"], extra: Partial<SaleRequest> = {}): SaleRequest => ({
  items,
  paymentMethod: "cash",
  amountPaid: 1000,
  customerId: null,
  notes: null,
  ...extra,
});
const stockOf = (id: string) => getMockStore().products.find((p) => p.id === id)!.stock_quantity;
const receiptCounter = () => getMockStore().shops.find((s) => s.id === GV)!.next_receipt_number;

beforeEach(() => {
  resetMockStore();
  sessionToken = undefined;
});

describe("what the till may see", () => {
  it("products carry no cost and only this shop's active items", async () => {
    const products = await pos.listPosProducts(PRIYA);
    expect(products.length).toBe(13);
    for (const p of products) {
      expect(Object.keys(p)).not.toEqual(
        expect.arrayContaining(["costPrice", "cost_price", "cost"]),
      );
    }
    expect(products.find((p) => p.id === WATER)?.taxRate).toBe(0); // own rate
    expect(products.find((p) => p.id === MILK)?.taxRate).toBe(18); // shop default (GST)
    expect(products.some((p) => p.id === CMH_CHARGER)).toBe(false);
  });

  it("context gives the cashier's discount limit and open shift", async () => {
    expect(await pos.getPosContext(PRIYA)).toMatchObject({
      maxDiscountPercent: 5,
      shift: { status: "open" },
    });
    expect(await pos.getPosContext(SAM)).toMatchObject({ maxDiscountPercent: 10, shift: null });
    expect((await pos.getPosContext(GINA)).maxDiscountPercent).toBe(100);
  });
});

describe("shifts", () => {
  it("a cashier must open a shift before selling", async () => {
    await expect(
      pos.createSale(SAM, sale([{ productId: MILK, quantity: 1, discountAmount: 0 }])),
    ).rejects.toThrow("Open a shift before making sales");
    await pos.openShift(SAM, 100);
    await expect(pos.openShift(SAM, 50)).rejects.toThrow("already have an open shift");
    await expect(
      pos.createSale(SAM, sale([{ productId: MILK, quantity: 1, discountAmount: 0 }])),
    ).resolves.toBeTruthy();
  });

  it("closing computes expected cash = opening + completed cash sales", async () => {
    await pos.openShift(SAM, 5000);
    const cash = await pos.createSale(
      SAM,
      sale([{ productId: MILK, quantity: 2, discountAmount: 0 }], { amountPaid: 700 }),
    );
    await pos.createSale(
      SAM,
      sale([{ productId: MILK, quantity: 1, discountAmount: 0 }], {
        paymentMethod: "card",
        amountPaid: 330.4,
      }),
    );
    const summary = (await pos.getShiftSummary(SAM))!;
    expect(summary.salesCount).toBe(2);
    expect(cash.total).toBe(660.8);
    expect(summary.byMethod.card).toBe(330.4);
    expect(summary.expectedCash).toBe(5000 + cash.total);

    const closed = await pos.closeShift(SAM, 5580, "short");
    expect(closed).toMatchObject({
      status: "closed",
      expected_cash: 5000 + cash.total,
      closing_cash: 5580,
      notes: "short",
    });
    await expect(pos.closeShift(SAM, 0, null)).rejects.toThrow("You have no open shift");
    expect((await pos.listMyShifts(SAM))[0].shift.id).toBe(closed.id);
  });

  it("a Shop Admin may sell without a shift", async () => {
    await expect(
      pos.createSale(GINA, sale([{ productId: MILK, quantity: 1, discountAmount: 0 }])),
    ).resolves.toMatchObject({
      shift_id: null,
    });
  });
});

describe("createSale (same rules as create_sale())", () => {
  it("prices from stored data, deducts stock, snapshots cost, numbers the receipt", async () => {
    const before = { milk: stockOf(MILK), counter: receiptCounter() };
    const s = await pos.createSale(
      PRIYA,
      sale(
        [
          { productId: MILK, quantity: 2, discountAmount: 10 },
          { productId: WATER, quantity: 3, discountAmount: 0 },
          { productId: BANANAS, quantity: 1.255, discountAmount: 0 },
        ],
        { customerId: JOHN, amountPaid: 1200 },
      ),
    );
    const expected = sumLines([
      priceLine(280, 2, 10, 18),
      priceLine(70, 3, 0, 0),
      priceLine(200, 1.255, 0, 18),
    ]);
    expect(s).toMatchObject({
      subtotal: expected.subtotal,
      discount_total: expected.discountTotal,
      tax_total: expected.taxTotal,
      total: expected.total,
      amount_paid: 1200,
      change_due: Math.round((1200 - expected.total) * 100) / 100,
      receipt_number: `GV-${String(before.counter).padStart(6, "0")}`,
      cashier_id: PRIYA.id,
      customer_id: JOHN,
    });
    expect(receiptCounter()).toBe(before.counter + 1);
    expect(stockOf(MILK)).toBe(before.milk - 2);
    const db = getMockStore();
    const items = db.sale_items.filter((i) => i.sale_id === s.id);
    expect(items).toHaveLength(3);
    expect(
      items.every((i) =>
        db.sale_item_costs.some((c) => c.sale_item_id === i.id && c.unit_cost > 0),
      ),
    ).toBe(true);
    expect(
      db.inventory_movements.filter((m) => m.sale_id === s.id && m.movement_type === "sale"),
    ).toHaveLength(3);
  });

  it("the same product twice is checked against stock cumulatively", async () => {
    const stock = stockOf(MILK);
    await expect(
      pos.createSale(
        PRIYA,
        sale([
          { productId: MILK, quantity: stock, discountAmount: 0 },
          { productId: MILK, quantity: 1, discountAmount: 0 },
        ]),
      ),
    ).rejects.toThrow(/Not enough stock for "Whole Milk 1L"/);
  });

  it.each([
    [
      "discount over the cashier's limit",
      [{ productId: MILK, quantity: 1, discountAmount: 15 }], // 15 / 280 ≈ 5.4%
      {},
      /exceeds your limit of 5%/,
    ],
    [
      "discount larger than the price",
      [{ productId: MILK, quantity: 1, discountAmount: 300 }],
      {},
      /larger than its price/,
    ],
    [
      "out-of-stock product",
      [{ productId: CHOCOLATE, quantity: 1, discountAmount: 0 }],
      {},
      /Not enough stock/,
    ],
    [
      "another shop's product",
      [{ productId: CMH_CHARGER, quantity: 1, discountAmount: 0 }],
      {},
      /Product is not available/,
    ],
    [
      "another shop's customer",
      [{ productId: MILK, quantity: 1, discountAmount: 0 }],
      { customerId: ALEX_CMH },
      /Customer not found/,
    ],
    [
      "underpayment",
      [{ productId: MILK, quantity: 1, discountAmount: 0 }],
      { amountPaid: 1 },
      /less than the total/,
    ],
    ["zero quantity", [{ productId: MILK, quantity: 0, discountAmount: 0 }], {}, /greater than 0/],
    ["empty cart", [], {}, /at least one item/],
  ] as const)("rejects %s, and changes nothing", async (_name, items, extra, message) => {
    const before = {
      milk: stockOf(MILK),
      counter: receiptCounter(),
      sales: getMockStore().sales.length,
    };
    await expect(pos.createSale(PRIYA, sale([...items], extra))).rejects.toThrow(message);
    expect({
      milk: stockOf(MILK),
      counter: receiptCounter(),
      sales: getMockStore().sales.length,
    }).toEqual(before);
  });

  it("allows a discount exactly at the limit, and any discount for a Shop Admin", async () => {
    // Milk 2 × 280 = 560 → 5% = 28 exactly.
    await expect(
      pos.createSale(PRIYA, sale([{ productId: MILK, quantity: 2, discountAmount: 28 }])),
    ).resolves.toBeTruthy();
    await expect(
      pos.createSale(GINA, sale([{ productId: MILK, quantity: 1, discountAmount: 280 }])),
    ).resolves.toBeTruthy();
  });

  it("a deactivated cashier or suspended shop cannot sell", async () => {
    getMockStore().profiles.find((p) => p.id === PRIYA.id)!.is_active = false;
    await expect(
      pos.createSale(PRIYA, sale([{ productId: MILK, quantity: 1, discountAmount: 0 }])),
    ).rejects.toThrow(/permission/);
    getMockStore().profiles.find((p) => p.id === PRIYA.id)!.is_active = true;
    getMockStore().shops.find((s) => s.id === GV)!.status = "suspended";
    await expect(
      pos.createSale(PRIYA, sale([{ productId: MILK, quantity: 1, discountAmount: 0 }])),
    ).rejects.toThrow(/suspended/);
  });
});

describe("receipts", () => {
  it("cashiers see only their own; Shop Admins see all; receipts carry no cost", async () => {
    const mine = await pos.listRecentReceipts(PRIYA);
    expect(mine.length).toBeGreaterThan(0);
    const db = getMockStore();
    expect(mine.every((r) => db.sales.find((s) => s.id === r.id)?.cashier_id === PRIYA.id)).toBe(
      true,
    );

    const samsSale = db.sales.find((s) => s.cashier_id === SAM.id)!;
    expect(await pos.getReceipt(PRIYA, samsSale.id)).toBeNull();
    const asAdmin = await pos.getReceipt(GINA, samsSale.id);
    expect(asAdmin?.cashierName).toBe("Sam Taylor");
    expect(JSON.stringify(asAdmin)).not.toMatch(/cost/i);

    const otherShopSale = db.sales.find((s) => s.shop_id === CMH)!;
    expect(await pos.getReceipt(GINA, otherShopSale.id)).toBeNull();
    expect(
      (await pos.listRecentReceipts(GINA)).every((r) => r.receipt_number.startsWith("GV-")),
    ).toBe(true);
  });
});

describe("completeSaleAction", () => {
  async function signInAs(id: string, role: AppRole) {
    sessionToken = await signMockSession({
      sub: id,
      role,
      exp: Math.floor(Date.now() / 1000) + 600,
    });
  }
  const cart = {
    items: [{ productId: MILK, quantity: 1, discountAmount: 0 }],
    paymentMethod: "cash",
    amountPaid: 400,
    customerId: null,
    notes: null,
  };

  it("a cashier completes a sale; the result has the receipt and change", async () => {
    await signInAs(PRIYA.id, "cashier");
    const result = await completeSaleAction(cart);
    expect(result).toMatchObject({ ok: true, total: 330.4, changeDue: 69.6 });
  });

  it("the Super Admin cannot sell", async () => {
    await signInAs("30000000-0000-4000-8000-000000000001", "super_admin");
    await expect(completeSaleAction(cart)).rejects.toThrow("REDIRECT:/unauthorized?reason=role");
  });

  it("malformed input is rejected before reaching the sale logic", async () => {
    await signInAs(PRIYA.id, "cashier");
    const sales = getMockStore().sales.length;
    for (const bad of [
      { ...cart, items: [{ productId: "not-a-uuid", quantity: 1, discountAmount: 0 }] },
      { ...cart, items: [{ productId: MILK, quantity: -1, discountAmount: 0 }] },
      { ...cart, paymentMethod: "bitcoin" },
      { ...cart, items: [] },
      null,
    ]) {
      expect((await completeSaleAction(bad)).ok).toBe(false);
    }
    // A price sent by the browser is simply ignored: there is no such field.
    const tampered = await completeSaleAction({
      ...cart,
      items: [{ productId: MILK, quantity: 1, discountAmount: 0, unitPrice: 0.01 }],
    });
    expect(tampered).toMatchObject({ ok: true, total: 330.4 });
    expect(getMockStore().sales.length).toBe(sales + 1);
  });

  it("business errors come back as a message, not a crash", async () => {
    await signInAs(SAM.id, "cashier"); // no open shift
    expect(await completeSaleAction(cart)).toEqual({
      ok: false,
      error: "Open a shift before making sales",
    });
  });
});
