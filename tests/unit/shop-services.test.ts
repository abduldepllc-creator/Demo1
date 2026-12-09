import { beforeEach, describe, expect, it } from "vitest";
import { verifyMockCredentials } from "@/lib/auth/mock-users";
import { getAccessProblem } from "@/lib/auth/types";
import { DEMO_PASSWORD } from "@/lib/mock";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import { summarize } from "@/lib/shop/reports";
import { productSchema } from "@/lib/validations/shop";
import * as shop from "@/services/shop/mock";

const GV = "20000000-0000-4000-8000-000000000001";
const CMH = "20000000-0000-4000-8000-000000000002";
const GV_OWNER = "30000000-0000-4000-8000-000000000011";
const GV_CASHIER = "30000000-0000-4000-8000-000000000012";
const CMH_CASHIER = "30000000-0000-4000-8000-000000000022";
const MILK = "50000000-0000-4000-8000-000000000104";
const CMH_CHARGER = "50000000-0000-4000-8000-000000000203";
const SB = "20000000-0000-4000-8000-000000000003";

const product = (fields: Record<string, string>) =>
  productSchema.parse({
    name: "Test Item",
    unit: "pcs",
    sellPrice: "2.50",
    costPrice: "1.00",
    lowStockThreshold: "2",
    trackStock: "on",
    isActive: "on",
    ...fields,
  });

const stockOf = (id: string) => getMockStore().products.find((p) => p.id === id)!.stock_quantity;
const movementSum = (id: string) =>
  Math.round(
    getMockStore()
      .inventory_movements.filter((m) => m.product_id === id)
      .reduce((s, m) => s + m.quantity_change, 0) * 1000,
  ) / 1000;

beforeEach(() => resetMockStore());

describe("tenant isolation", () => {
  it("a shop never sees or changes another shop's rows", async () => {
    expect(await shop.getProduct(GV, CMH_CHARGER)).toBeNull();
    await expect(shop.updateProduct(GV, CMH_CHARGER, product({}))).rejects.toThrow(
      "Product not found",
    );
    await expect(shop.deleteProduct(GV, CMH_CHARGER)).rejects.toThrow("Product not found");
    await expect(
      shop.recordMovement(GV, GV_OWNER, {
        type: "purchase",
        productId: CMH_CHARGER,
        quantity: 5,
        note: null,
      }),
    ).rejects.toThrow("Product not found");
    expect(await shop.getCashier(GV, CMH_CASHIER)).toBeNull();
    await expect(shop.deleteCashier(GV, CMH_CASHIER)).rejects.toThrow("Cashier not found");

    const cmhSale = getMockStore().sales.find((s) => s.shop_id === CMH)!;
    expect(await shop.getSaleDetail(GV, cmhSale.id)).toBeNull();
    await expect(shop.voidSale(GV, GV_OWNER, cmhSale.id, "hijack")).rejects.toThrow(
      "Sale not found",
    );
    expect(cmhSale.status).toBe("completed");

    const lists = await Promise.all([
      shop.listProducts(GV, { status: "all" }),
      shop.listCustomers(GV),
      shop.listStaff(GV),
      shop.listMovements(GV, { limit: 1000 }),
      shop.listSales(GV, { pageSize: 1000 }).then((p) => p.rows),
    ]);
    for (const rows of lists) {
      expect(rows.every((r) => !("shop_id" in r) || r.shop_id === GV)).toBe(true);
    }
    expect((await shop.listStaff(GV)).every((s) => s.email.includes("greenvalley"))).toBe(true);
  });
});

describe("products", () => {
  it("create with opening stock records a purchase movement", async () => {
    const id = await shop.createProduct(GV, GV_OWNER, product({ openingStock: "12" }));
    expect(stockOf(id)).toBe(12);
    expect(movementSum(id)).toBe(12);
    const created = await shop.getProduct(GV, id);
    expect(created?.costPrice).toBe(1);
  });

  it("SKU and barcode are unique per shop, but may repeat across shops", async () => {
    await expect(
      shop.createProduct(GV, GV_OWNER, product({ sku: "GV-DA-001" })),
    ).rejects.toMatchObject({
      field: "sku",
    });
    await expect(
      shop.createProduct(GV, GV_OWNER, product({ barcode: "2000000000104" })),
    ).rejects.toMatchObject({
      field: "barcode",
    });
    // Another shop may use the same SKU.
    await expect(
      shop.createProduct(CMH, GV_OWNER, product({ sku: "GV-DA-001" })),
    ).resolves.toBeTypeOf("string");
  });

  it("deleting a product keeps past sale lines (name snapshot)", async () => {
    await shop.deleteProduct(GV, MILK);
    const lines = getMockStore().sale_items.filter((i) => i.product_name === "Whole Milk 1L");
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((i) => i.product_id === null)).toBe(true);
  });

  it("deleting a category leaves its products uncategorised", async () => {
    const cats = await shop.listCategories(GV);
    const dairy = cats.find((c) => c.name === "Dairy")!;
    await shop.deleteCategory(GV, dairy.id);
    expect((await shop.getProduct(GV, MILK))?.category_id).toBeNull();
    await expect(shop.createCategory(GV, "beverages")).rejects.toMatchObject({ field: "name" });
  });
});

describe("inventory", () => {
  it("purchase, damage and stock count all go through movements", async () => {
    const start = stockOf(MILK);
    await shop.recordMovement(GV, GV_OWNER, {
      type: "purchase",
      productId: MILK,
      quantity: 10,
      note: null,
    });
    expect(stockOf(MILK)).toBe(start + 10);
    await shop.recordMovement(GV, GV_OWNER, {
      type: "damage",
      productId: MILK,
      quantity: 3,
      note: "Leaked",
    });
    expect(stockOf(MILK)).toBe(start + 7);
    // Stock count: set to exactly 50; the change is calculated.
    await shop.recordMovement(GV, GV_OWNER, {
      type: "adjustment",
      productId: MILK,
      quantity: 50,
      note: null,
    });
    expect(stockOf(MILK)).toBe(50);
    expect(movementSum(MILK)).toBe(50);
  });

  it("rejects a count equal to stock and damage beyond stock", async () => {
    await expect(
      shop.recordMovement(GV, GV_OWNER, {
        type: "adjustment",
        productId: MILK,
        quantity: stockOf(MILK),
        note: null,
      }),
    ).rejects.toMatchObject({ field: "quantity" });
    await expect(
      shop.recordMovement(GV, GV_OWNER, {
        type: "damage",
        productId: MILK,
        quantity: 9999,
        note: null,
      }),
    ).rejects.toThrow(/in stock/);
  });

  it("damage beyond stock is allowed when the shop allows negative stock", async () => {
    getMockStore().shops.find((s) => s.id === GV)!.allow_negative_stock = true;
    await shop.recordMovement(GV, GV_OWNER, {
      type: "damage",
      productId: MILK,
      quantity: 9999,
      note: null,
    });
    expect(stockOf(MILK)).toBeLessThan(0);
  });
});

describe("staff", () => {
  it("new cashier signs in with their password; deactivation blocks them", async () => {
    const id = await shop.createCashier(GV, {
      fullName: "New Cashier",
      email: "new.cashier@example.com",
      password: "Cashier123",
      maxDiscountPercent: 7.5,
    });
    const user = verifyMockCredentials("new.cashier@example.com", "Cashier123");
    expect(user).toMatchObject({ id, role: "cashier" });
    expect(getMockStore().profiles.find((p) => p.id === id)?.max_discount_percent).toBe(7.5);

    await shop.updateCashier(GV, {
      cashierId: id,
      fullName: "New Cashier",
      maxDiscountPercent: 5,
      isActive: false,
    });
    expect(getAccessProblem(verifyMockCredentials("new.cashier@example.com", "Cashier123")!)).toBe(
      "inactive",
    );

    await shop.resetCashierPassword(GV, id, "Changed123");
    expect(verifyMockCredentials("new.cashier@example.com", "Cashier123")).toBeNull();
    expect(verifyMockCredentials("new.cashier@example.com", "Changed123")).not.toBeNull();
  });

  it("enforces the plan's cashier limit (Starter = 2)", async () => {
    // City Mobile Hub is on Starter and already has 1 cashier.
    await shop.createCashier(CMH, {
      fullName: "Second",
      email: "second@example.com",
      password: "Second123",
      maxDiscountPercent: 0,
    });
    await expect(
      shop.createCashier(CMH, {
        fullName: "Third",
        email: "third@example.com",
        password: "Third1234",
        maxDiscountPercent: 0,
      }),
    ).rejects.toThrow(/plan allows 2 cashiers/);
  });

  it("a Shop Admin cannot manage another Shop Admin (only cashiers)", async () => {
    await expect(
      shop.updateCashier(GV, {
        cashierId: GV_OWNER,
        fullName: "x",
        maxDiscountPercent: 100,
        isActive: false,
      }),
    ).rejects.toThrow("Cashier not found");
    await expect(shop.resetCashierPassword(GV, GV_OWNER, "Hijack123")).rejects.toThrow(
      "Cashier not found",
    );
    expect(verifyMockCredentials("owner.greenvalley@example.com", DEMO_PASSWORD)).not.toBeNull();
  });

  it("deleting a cashier keeps their sales, without a cashier", async () => {
    const before = getMockStore().sales.filter((s) => s.cashier_id === GV_CASHIER).length;
    expect(before).toBeGreaterThan(0);
    await shop.deleteCashier(GV, GV_CASHIER);
    expect(getMockStore().sales.filter((s) => s.cashier_id === GV_CASHIER)).toHaveLength(0);
    expect(getMockStore().sales.filter((s) => s.shop_id === GV)).toHaveLength(6);
    expect(verifyMockCredentials("cashier1.greenvalley@example.com", DEMO_PASSWORD)).toBeNull();
  });
});

describe("sales", () => {
  it("voiding returns stock, logs who/why, and removes the sale from revenue", async () => {
    const { rows } = await shop.listSales(GV, { status: "completed", pageSize: 100 });
    const target = rows.find((s) => s.receipt_number === "GV-000001")!;
    const detail = (await shop.getSaleDetail(GV, target.id))!;
    const milkLine = detail.items.find((i) => i.product_id === MILK)!;
    const stockBefore = stockOf(MILK);
    const all = () => shop.listReportSales(GV, new Date(0), new Date(8.64e15));
    const revenueBefore = summarize(await all()).netSales;

    await shop.voidSale(GV, GV_OWNER, target.id, "Returned");

    expect(stockOf(MILK)).toBe(stockBefore + milkLine.quantity);
    expect(movementSum(MILK)).toBe(stockOf(MILK));
    const after = (await shop.getSaleDetail(GV, target.id))!;
    expect(after.sale).toMatchObject({
      status: "voided",
      void_reason: "Returned",
      voided_by: GV_OWNER,
    });
    expect(after.voidedByName).toBe("Gina Valley");
    expect(summarize(await all()).netSales).toBeCloseTo(
      revenueBefore - (target.subtotal - target.discount_total),
    );

    await expect(shop.voidSale(GV, GV_OWNER, target.id, "again")).rejects.toThrow("Only completed");
  });

  it("sale detail carries cost snapshots for profit", async () => {
    const { rows } = await shop.listSales(GV, { pageSize: 1 });
    const detail = (await shop.getSaleDetail(GV, rows[0].id))!;
    expect(detail.items.every((i) => i.unitCost > 0)).toBe(true);
  });

  it("filters by status, cashier and paginates", async () => {
    const voided = await shop.listSales(GV, { status: "voided" });
    expect(voided.rows.every((s) => s.status === "voided")).toBe(true);
    const byCashier = await shop.listSales(GV, { cashierId: GV_CASHIER });
    expect(byCashier.rows.every((s) => s.cashier_id === GV_CASHIER)).toBe(true);
    const page2 = await shop.listSales(GV, { page: 2, pageSize: 4 });
    expect(page2.rows).toHaveLength(2);
    expect(page2.total).toBe(6);
  });
});

describe("customers and settings", () => {
  it("phone is unique per shop; deleting keeps sales", async () => {
    await expect(
      shop.createCustomer(GV, { name: "Dup", phone: "+1 555 1001", email: null, notes: null }),
    ).rejects.toMatchObject({ field: "phone" });
    const john = (await shop.listCustomers(GV, "john"))[0];
    expect(john.salesCount).toBe(1);
    await shop.deleteCustomer(GV, john.id);
    expect(getMockStore().sales.filter((s) => s.shop_id === GV)).toHaveLength(6);
  });

  it("settings update the shop", async () => {
    await shop.updateShopSettings(GV, {
      name: "Green Valley Market",
      email: null,
      phone: null,
      address: null,
      currency: "EUR",
      taxRate: 7,
      receiptFooter: "Bye!",
      allowNegativeStock: true,
    });
    expect(await shop.getShop(GV)).toMatchObject({
      name: "Green Valley Market",
      currency: "EUR",
      tax_rate: 7,
    });
    // Platform-controlled fields are untouched.
    expect(await shop.getShop(GV)).toMatchObject({
      status: "active",
      slug: "green-valley-grocery",
    });
  });

  it("plan usage reflects the shop's plan", async () => {
    expect(await shop.getPlanUsage(GV)).toMatchObject({
      planName: "Pro",
      maxCashiers: 10,
      cashierCount: 2,
    });
    expect(await shop.getPlanUsage(SB)).toMatchObject({ planName: "Starter", maxProducts: 200 });
  });
});
