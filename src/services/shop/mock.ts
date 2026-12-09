/**
 * MOCK implementation of the Shop Admin services, on the in-memory store.
 * Mirrors the database rules: per-shop uniqueness, stock changes only via
 * inventory movements, void_sale() behaviour, FK cascades / SET NULL, and
 * plan limits.
 *
 * Every function takes the shopId first and only ever touches that shop.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import type { ReportSale } from "@/lib/shop/reports";
import { getMockStore, hashPassword, type MockStore } from "@/lib/mock/store";
import type {
  CreateCashierInput,
  CustomerInput,
  MovementInput,
  ProductInput,
  ShopSettingsInput,
  UpdateCashierInput,
} from "@/lib/validations/shop";
import type { InventoryMovementType, Shop } from "@/types/models";
import {
  ShopError,
  type CashierRow,
  type CategoryRow,
  type CustomerRow,
  type MovementRow,
  type PlanUsage,
  type ProductFilter,
  type ProductRow,
  type SaleDetail,
  type SaleFilter,
  type SalePage,
} from "./types";

const now = () => new Date().toISOString();
const round3 = (n: number) => Math.round(n * 1000) / 1000;
const clone = <T>(value: T): T => structuredClone(value);

function shopOf(db: MockStore, shopId: string): Shop {
  const shop = db.shops.find((s) => s.id === shopId);
  if (!shop) throw new ShopError("Shop not found");
  return shop;
}

function profileName(db: MockStore, id: string | null): string | null {
  if (!id) return null;
  const p = db.profiles.find((x) => x.id === id);
  return p ? p.full_name || p.email : null;
}

/** The ONLY way stock changes: record a movement and apply it (like the DB trigger). */
function applyMovement(
  db: MockStore,
  m: {
    shopId: string;
    productId: string;
    type: InventoryMovementType;
    change: number;
    saleId?: string | null;
    note?: string | null;
    actorId: string | null;
  },
) {
  const product = db.products.find((p) => p.id === m.productId && p.shop_id === m.shopId);
  if (!product) throw new ShopError("Product not found");
  db.inventory_movements.push({
    id: randomUUID(),
    shop_id: m.shopId,
    product_id: m.productId,
    movement_type: m.type,
    quantity_change: round3(m.change),
    sale_id: m.saleId ?? null,
    note: m.note ?? null,
    created_by: m.actorId,
    created_at: now(),
  });
  product.stock_quantity = round3(product.stock_quantity + m.change);
  product.updated_at = now();
}

// ---------------------------------------------------------------------------
// Plan limits
// ---------------------------------------------------------------------------
export async function getPlanUsage(shopId: string): Promise<PlanUsage> {
  const db = getMockStore();
  const sub = db.subscriptions.find((s) => s.shop_id === shopId);
  const plan = sub ? db.plans.find((p) => p.id === sub.plan_id) : undefined;
  return {
    planName: plan?.name ?? null,
    maxCashiers: plan?.max_cashiers ?? null,
    maxProducts: plan?.max_products ?? null,
    cashierCount: db.profiles.filter((p) => p.shop_id === shopId && p.role === "cashier").length,
    productCount: db.products.filter((p) => p.shop_id === shopId).length,
  };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export async function listProducts(
  shopId: string,
  filter: ProductFilter = {},
): Promise<ProductRow[]> {
  const db = getMockStore();
  const search = filter.search?.trim().toLowerCase();
  const status = filter.status ?? "active";

  return db.products
    .filter((p) => p.shop_id === shopId)
    .filter((p) => status === "all" || p.is_active === (status === "active"))
    .filter((p) => !filter.categoryId || p.category_id === filter.categoryId)
    .filter(
      (p) => !filter.lowStockOnly || (p.track_stock && p.stock_quantity <= p.low_stock_threshold),
    )
    .filter(
      (p) =>
        !search ||
        p.name.toLowerCase().includes(search) ||
        p.sku?.toLowerCase().includes(search) ||
        p.barcode?.includes(search),
    )
    .map((p) => ({
      ...clone(p),
      categoryName: db.categories.find((c) => c.id === p.category_id)?.name ?? null,
      costPrice: db.product_costs.find((c) => c.product_id === p.id)?.cost_price ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProduct(shopId: string, productId: string): Promise<ProductRow | null> {
  return (await listProducts(shopId, { status: "all" })).find((p) => p.id === productId) ?? null;
}

function assertUniqueProduct(
  db: MockStore,
  shopId: string,
  input: ProductInput,
  exceptId?: string,
) {
  const others = db.products.filter((p) => p.shop_id === shopId && p.id !== exceptId);
  if (input.sku && others.some((p) => p.sku === input.sku)) {
    throw new ShopError("Another product already uses this SKU", "sku");
  }
  if (input.barcode && others.some((p) => p.barcode === input.barcode)) {
    throw new ShopError("Another product already uses this barcode", "barcode");
  }
  if (
    input.categoryId &&
    !db.categories.some((c) => c.id === input.categoryId && c.shop_id === shopId)
  ) {
    throw new ShopError("Category not found", "categoryId");
  }
}

export async function createProduct(
  shopId: string,
  actorId: string,
  input: ProductInput,
): Promise<string> {
  const db = getMockStore();
  const usage = await getPlanUsage(shopId);
  if (usage.maxProducts !== null && usage.productCount >= usage.maxProducts) {
    throw new ShopError(
      `Your ${usage.planName} plan allows ${usage.maxProducts} products. Ask the platform to upgrade your plan.`,
    );
  }
  assertUniqueProduct(db, shopId, input);

  const id = randomUUID();
  db.products.push({
    id,
    shop_id: shopId,
    category_id: input.categoryId,
    name: input.name,
    sku: input.sku,
    barcode: input.barcode,
    description: null,
    unit: input.unit,
    sell_price: input.sellPrice,
    tax_rate: input.taxRate,
    stock_quantity: 0,
    low_stock_threshold: input.lowStockThreshold,
    track_stock: input.trackStock,
    image_url: null,
    is_active: input.isActive,
    created_at: now(),
    updated_at: now(),
  });
  db.product_costs.push({
    product_id: id,
    shop_id: shopId,
    cost_price: input.costPrice,
    updated_at: now(),
  });

  if (input.trackStock && input.openingStock && input.openingStock > 0) {
    applyMovement(db, {
      shopId,
      productId: id,
      type: "purchase",
      change: input.openingStock,
      note: "Opening stock",
      actorId,
    });
  }
  return id;
}

export async function updateProduct(
  shopId: string,
  productId: string,
  input: ProductInput,
): Promise<void> {
  const db = getMockStore();
  const product = db.products.find((p) => p.id === productId && p.shop_id === shopId);
  if (!product) throw new ShopError("Product not found");
  assertUniqueProduct(db, shopId, input, productId);

  Object.assign(product, {
    category_id: input.categoryId,
    name: input.name,
    sku: input.sku,
    barcode: input.barcode,
    unit: input.unit,
    sell_price: input.sellPrice,
    tax_rate: input.taxRate,
    low_stock_threshold: input.lowStockThreshold,
    track_stock: input.trackStock,
    is_active: input.isActive,
    updated_at: now(),
  });
  const cost = db.product_costs.find((c) => c.product_id === productId);
  if (cost) Object.assign(cost, { cost_price: input.costPrice, updated_at: now() });
  else
    db.product_costs.push({
      product_id: productId,
      shop_id: shopId,
      cost_price: input.costPrice,
      updated_at: now(),
    });
}

/** Like ON DELETE: costs and movements go; past sale lines keep their snapshot name. */
export async function deleteProduct(shopId: string, productId: string): Promise<string> {
  const db = getMockStore();
  const product = db.products.find((p) => p.id === productId && p.shop_id === shopId);
  if (!product) throw new ShopError("Product not found");
  db.products = db.products.filter((p) => p.id !== productId);
  db.product_costs = db.product_costs.filter((c) => c.product_id !== productId);
  db.inventory_movements = db.inventory_movements.filter((m) => m.product_id !== productId);
  for (const item of db.sale_items) if (item.product_id === productId) item.product_id = null;
  return product.name;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export async function listCategories(shopId: string): Promise<CategoryRow[]> {
  const db = getMockStore();
  return db.categories
    .filter((c) => c.shop_id === shopId)
    .map((c) => ({
      ...clone(c),
      productCount: db.products.filter((p) => p.category_id === c.id).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function assertUniqueCategory(db: MockStore, shopId: string, name: string, exceptId?: string) {
  if (
    db.categories.some(
      (c) =>
        c.shop_id === shopId && c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new ShopError("A category with this name already exists", "name");
  }
}

export async function createCategory(shopId: string, name: string): Promise<string> {
  const db = getMockStore();
  assertUniqueCategory(db, shopId, name);
  const id = randomUUID();
  db.categories.push({
    id,
    shop_id: shopId,
    name,
    description: null,
    created_at: now(),
    updated_at: now(),
  });
  return id;
}

export async function renameCategory(
  shopId: string,
  categoryId: string,
  name: string,
): Promise<void> {
  const db = getMockStore();
  const category = db.categories.find((c) => c.id === categoryId && c.shop_id === shopId);
  if (!category) throw new ShopError("Category not found");
  assertUniqueCategory(db, shopId, name, categoryId);
  Object.assign(category, { name, updated_at: now() });
}

/** Products in the category stay, uncategorised (ON DELETE SET NULL). */
export async function deleteCategory(shopId: string, categoryId: string): Promise<void> {
  const db = getMockStore();
  if (!db.categories.some((c) => c.id === categoryId && c.shop_id === shopId)) {
    throw new ShopError("Category not found");
  }
  db.categories = db.categories.filter((c) => c.id !== categoryId);
  for (const p of db.products) if (p.category_id === categoryId) p.category_id = null;
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export async function listMovements(
  shopId: string,
  { productId, limit = 50 }: { productId?: string; limit?: number } = {},
): Promise<MovementRow[]> {
  const db = getMockStore();
  return db.inventory_movements
    .filter((m) => m.shop_id === shopId && (!productId || m.product_id === productId))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((m) => {
      const product = db.products.find((p) => p.id === m.product_id);
      return {
        ...clone(m),
        productName: product?.name ?? "Deleted product",
        unit: product?.unit ?? "",
        createdByName: profileName(db, m.created_by),
      };
    });
}

/** Records purchase / damage / stock-count adjustment. Returns the new stock level. */
export async function recordMovement(
  shopId: string,
  actorId: string,
  input: MovementInput,
): Promise<number> {
  const db = getMockStore();
  const shop = shopOf(db, shopId);
  const product = db.products.find((p) => p.id === input.productId && p.shop_id === shopId);
  if (!product) throw new ShopError("Product not found", "productId");
  if (!product.track_stock) {
    throw new ShopError("Stock is not tracked for this product", "productId");
  }

  const change =
    input.type === "purchase"
      ? input.quantity
      : input.type === "damage"
        ? -input.quantity
        : round3(input.quantity - product.stock_quantity);

  if (change === 0)
    throw new ShopError("The counted quantity already matches the stock", "quantity");
  if (!shop.allow_negative_stock && product.stock_quantity + change < 0) {
    throw new ShopError(`Only ${product.stock_quantity} in stock`, "quantity");
  }

  applyMovement(db, {
    shopId,
    productId: product.id,
    type: input.type,
    change,
    note: input.note,
    actorId,
  });
  return product.stock_quantity;
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------
export async function listStaff(shopId: string): Promise<CashierRow[]> {
  return getMockStore()
    .profiles.filter((p) => p.shop_id === shopId && p.role !== "super_admin")
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: p.email,
      role: p.role as CashierRow["role"],
      isActive: p.is_active,
      maxDiscountPercent: p.max_discount_percent,
      createdAt: p.created_at,
    }))
    .sort((a, b) => a.role.localeCompare(b.role) || a.fullName.localeCompare(b.fullName));
}

function cashierOf(db: MockStore, shopId: string, cashierId: string) {
  // Shop Admins may only manage CASHIERS of their own shop (same as RLS).
  const profile = db.profiles.find(
    (p) => p.id === cashierId && p.shop_id === shopId && p.role === "cashier",
  );
  if (!profile) throw new ShopError("Cashier not found");
  return profile;
}

export async function getCashier(shopId: string, cashierId: string): Promise<CashierRow | null> {
  return (await listStaff(shopId)).find((s) => s.id === cashierId && s.role === "cashier") ?? null;
}

export async function createCashier(shopId: string, input: CreateCashierInput): Promise<string> {
  const db = getMockStore();
  const usage = await getPlanUsage(shopId);
  if (usage.maxCashiers !== null && usage.cashierCount >= usage.maxCashiers) {
    throw new ShopError(
      `Your ${usage.planName} plan allows ${usage.maxCashiers} cashiers. Ask the platform to upgrade your plan.`,
    );
  }
  if (db.profiles.some((p) => p.email.toLowerCase() === input.email)) {
    throw new ShopError("An account with this email already exists", "email");
  }
  const id = randomUUID();
  db.profiles.push({
    id,
    shop_id: shopId,
    role: "cashier",
    email: input.email,
    full_name: input.fullName,
    phone: null,
    is_active: true,
    max_discount_percent: input.maxDiscountPercent,
    created_at: now(),
    updated_at: now(),
  });
  db.passwordHashes[id] = hashPassword(input.password);
  return id;
}

export async function updateCashier(shopId: string, input: UpdateCashierInput): Promise<void> {
  const profile = cashierOf(getMockStore(), shopId, input.cashierId);
  Object.assign(profile, {
    full_name: input.fullName,
    max_discount_percent: input.maxDiscountPercent,
    is_active: input.isActive,
    updated_at: now(),
  });
}

export async function resetCashierPassword(
  shopId: string,
  cashierId: string,
  password: string,
): Promise<void> {
  const db = getMockStore();
  cashierOf(db, shopId, cashierId);
  db.passwordHashes[cashierId] = hashPassword(password);
}

/** Like deleting the auth user: profile goes, sales/shifts keep a null cashier. */
export async function deleteCashier(shopId: string, cashierId: string): Promise<string> {
  const db = getMockStore();
  const profile = cashierOf(db, shopId, cashierId);
  db.profiles = db.profiles.filter((p) => p.id !== cashierId);
  delete db.passwordHashes[cashierId];
  for (const s of db.sales) if (s.cashier_id === cashierId) s.cashier_id = null;
  for (const s of db.shifts) if (s.cashier_id === cashierId) s.cashier_id = null;
  return profile.full_name || profile.email;
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export async function listCustomers(shopId: string, search?: string): Promise<CustomerRow[]> {
  const db = getMockStore();
  const q = search?.trim().toLowerCase();
  return db.customers
    .filter((c) => c.shop_id === shopId)
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.email?.toLowerCase().includes(q),
    )
    .map((c) => {
      const sales = db.sales.filter((s) => s.customer_id === c.id && s.status === "completed");
      return {
        ...clone(c),
        salesCount: sales.length,
        totalSpent: Math.round(sales.reduce((sum, s) => sum + s.total, 0) * 100) / 100,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCustomer(shopId: string, customerId: string): Promise<CustomerRow | null> {
  return (await listCustomers(shopId)).find((c) => c.id === customerId) ?? null;
}

function assertUniquePhone(db: MockStore, shopId: string, phone: string | null, exceptId?: string) {
  if (
    phone &&
    db.customers.some((c) => c.shop_id === shopId && c.id !== exceptId && c.phone === phone)
  ) {
    throw new ShopError("Another customer already has this phone number", "phone");
  }
}

export async function createCustomer(shopId: string, input: CustomerInput): Promise<string> {
  const db = getMockStore();
  assertUniquePhone(db, shopId, input.phone);
  const id = randomUUID();
  db.customers.push({ id, shop_id: shopId, ...input, created_at: now(), updated_at: now() });
  return id;
}

export async function updateCustomer(
  shopId: string,
  customerId: string,
  input: CustomerInput,
): Promise<void> {
  const db = getMockStore();
  const customer = db.customers.find((c) => c.id === customerId && c.shop_id === shopId);
  if (!customer) throw new ShopError("Customer not found");
  assertUniquePhone(db, shopId, input.phone, customerId);
  Object.assign(customer, { ...input, updated_at: now() });
}

/** Past sales keep their totals; their customer link is cleared (SET NULL). */
export async function deleteCustomer(shopId: string, customerId: string): Promise<string> {
  const db = getMockStore();
  const customer = db.customers.find((c) => c.id === customerId && c.shop_id === shopId);
  if (!customer) throw new ShopError("Customer not found");
  db.customers = db.customers.filter((c) => c.id !== customerId);
  for (const s of db.sales) if (s.customer_id === customerId) s.customer_id = null;
  return customer.name;
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
export async function listSales(shopId: string, filter: SaleFilter = {}): Promise<SalePage> {
  const db = getMockStore();
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 25;
  const rows = db.sales
    .filter((s) => s.shop_id === shopId)
    .filter((s) => !filter.from || Date.parse(s.created_at) >= filter.from.getTime())
    .filter((s) => !filter.to || Date.parse(s.created_at) <= filter.to.getTime())
    .filter((s) => !filter.cashierId || s.cashier_id === filter.cashierId)
    .filter((s) => !filter.status || s.status === filter.status)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    rows: rows.slice((page - 1) * pageSize, page * pageSize).map((s) => ({
      ...clone(s),
      cashierName: profileName(db, s.cashier_id),
      customerName: db.customers.find((c) => c.id === s.customer_id)?.name ?? null,
    })),
    total: rows.length,
    page,
    pageSize,
  };
}

export async function getSaleDetail(shopId: string, saleId: string): Promise<SaleDetail | null> {
  const db = getMockStore();
  const sale = db.sales.find((s) => s.id === saleId && s.shop_id === shopId);
  if (!sale) return null;
  return {
    sale: clone(sale),
    items: db.sale_items
      .filter((i) => i.sale_id === saleId)
      .map((i) => ({
        ...clone(i),
        unitCost: db.sale_item_costs.find((c) => c.sale_item_id === i.id)?.unit_cost ?? 0,
      })),
    cashierName: profileName(db, sale.cashier_id),
    customerName: db.customers.find((c) => c.id === sale.customer_id)?.name ?? null,
    voidedByName: profileName(db, sale.voided_by),
  };
}

/** Same rules as the void_sale() database function. */
export async function voidSale(
  shopId: string,
  actorId: string,
  saleId: string,
  reason: string,
): Promise<string> {
  const db = getMockStore();
  const sale = db.sales.find((s) => s.id === saleId && s.shop_id === shopId);
  if (!sale) throw new ShopError("Sale not found");
  if (sale.status !== "completed") throw new ShopError("Only completed sales can be voided");

  for (const item of db.sale_items.filter((i) => i.sale_id === saleId)) {
    const product = db.products.find((p) => p.id === item.product_id);
    if (product?.track_stock) {
      applyMovement(db, {
        shopId,
        productId: product.id,
        type: "sale_void",
        change: item.quantity,
        saleId,
        note: reason,
        actorId,
      });
    }
  }
  Object.assign(sale, {
    status: "voided",
    voided_at: now(),
    voided_by: actorId,
    void_reason: reason,
  });
  return sale.receipt_number;
}

/** Every sale in [from, to] with its items and cost snapshots, for reports. */
export async function listReportSales(shopId: string, from: Date, to: Date): Promise<ReportSale[]> {
  const db = getMockStore();
  return db.sales
    .filter(
      (s) =>
        s.shop_id === shopId &&
        Date.parse(s.created_at) >= from.getTime() &&
        Date.parse(s.created_at) <= to.getTime(),
    )
    .map((s) => ({
      id: s.id,
      createdAt: s.created_at,
      status: s.status,
      paymentMethod: s.payment_method,
      cashierId: s.cashier_id,
      cashierName: profileName(db, s.cashier_id),
      subtotal: s.subtotal,
      discountTotal: s.discount_total,
      taxTotal: s.tax_total,
      total: s.total,
      items: db.sale_items
        .filter((i) => i.sale_id === s.id)
        .map((i) => ({
          productId: i.product_id,
          productName: i.product_name,
          quantity: i.quantity,
          unitPrice: i.unit_price,
          discount: i.discount_amount,
          tax: i.tax_amount,
          unitCost: db.sale_item_costs.find((c) => c.sale_item_id === i.id)?.unit_cost ?? 0,
        })),
    }));
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function getShop(shopId: string): Promise<Shop> {
  return clone(shopOf(getMockStore(), shopId));
}

export async function updateShopSettings(shopId: string, input: ShopSettingsInput): Promise<void> {
  const shop = shopOf(getMockStore(), shopId);
  Object.assign(shop, {
    name: input.name,
    email: input.email,
    phone: input.phone,
    address: input.address,
    currency: input.currency,
    tax_rate: input.taxRate,
    receipt_footer: input.receiptFooter,
    allow_negative_stock: input.allowNegativeStock,
    updated_at: now(),
  });
}
