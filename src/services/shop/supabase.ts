/**
 * SUPABASE implementation of the Shop Admin services.
 *
 * Every query runs with the Shop Admin's own session, so RLS limits it to
 * their shop. As a second line of defence each query ALSO filters by the
 * shopId taken from the session. The secret-key admin API is used only for
 * cashier login accounts (create, password reset, delete), and only after
 * confirming through RLS that the target is a cashier of this shop.
 */
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ReportSale } from "@/lib/shop/reports";
import type {
  CreateCashierInput,
  CustomerInput,
  MovementInput,
  ProductInput,
  ShopSettingsInput,
  UpdateCashierInput,
} from "@/lib/validations/shop";
import type { Shop } from "@/types/models";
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

type DbError = { message: string; code?: string; details?: string };

/** Unexpected database errors are bugs: fail loudly, never silently. */
function fail(context: string, error: DbError): never {
  throw new Error(`${context}: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}

/** Maps unique-constraint violations (23505) to a field message. */
function uniqueViolation(error: DbError, map: Record<string, [string, string]>): never | void {
  if (error.code !== "23505") return;
  const text = `${error.message} ${error.details ?? ""}`;
  for (const [constraint, [field, message]] of Object.entries(map)) {
    if (text.includes(constraint)) throw new ShopError(message, field);
  }
}

/** PostgREST returns at most ~1000 rows per request; fetch page by page. */
async function fetchAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: DbError | null }>,
  context: string,
): Promise<T[]> {
  const pageSize = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) fail(context, error);
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) return all;
  }
}

// ---------------------------------------------------------------------------
// Plan limits
// ---------------------------------------------------------------------------
export async function getPlanUsage(shopId: string): Promise<PlanUsage> {
  const supabase = await createClient();
  const [sub, cashiers, products] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("plan:plans(name, max_cashiers, max_products)")
      .eq("shop_id", shopId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .eq("role", "cashier"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("shop_id", shopId),
  ]);
  if (sub.error) fail("Loading plan", sub.error);
  if (cashiers.error) fail("Counting cashiers", cashiers.error);
  if (products.error) fail("Counting products", products.error);
  const plan = sub.data?.plan ?? null;
  return {
    planName: plan?.name ?? null,
    maxCashiers: plan?.max_cashiers ?? null,
    maxProducts: plan?.max_products ?? null,
    cashierCount: cashiers.count ?? 0,
    productCount: products.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
const PRODUCT_SELECT = "*, category:categories(name), cost:product_costs(cost_price)" as const;

export async function listProducts(
  shopId: string,
  filter: ProductFilter = {},
): Promise<ProductRow[]> {
  const supabase = await createClient();
  const status = filter.status ?? "active";
  const rows = await fetchAll((from, to) => {
    let q = supabase
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("shop_id", shopId)
      .order("name")
      .range(from, to);
    if (status !== "all") q = q.eq("is_active", status === "active");
    if (filter.categoryId) q = q.eq("category_id", filter.categoryId);
    const search = filter.search?.trim().replace(/[,()%*]/g, " ");
    if (search) q = q.or(`name.ilike.%${search}%,sku.ilike.%${search}%,barcode.ilike.%${search}%`);
    return q;
  }, "Loading products");

  return rows
    .map(({ category, cost, ...p }) => ({
      ...p,
      categoryName: category?.name ?? null,
      costPrice: cost?.cost_price ?? 0,
    }))
    .filter(
      (p) => !filter.lowStockOnly || (p.track_stock && p.stock_quantity <= p.low_stock_threshold),
    );
}

export async function getProduct(shopId: string, productId: string): Promise<ProductRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("shop_id", shopId)
    .eq("id", productId)
    .maybeSingle();
  if (error) fail("Loading product", error);
  if (!data) return null;
  const { category, cost, ...p } = data;
  return { ...p, categoryName: category?.name ?? null, costPrice: cost?.cost_price ?? 0 };
}

const PRODUCT_UNIQUE = {
  products_shop_id_sku_key: ["sku", "Another product already uses this SKU"],
  products_shop_id_barcode_key: ["barcode", "Another product already uses this barcode"],
} satisfies Record<string, [string, string]>;

export async function createProduct(
  shopId: string,
  actorId: string,
  input: ProductInput,
): Promise<string> {
  const usage = await getPlanUsage(shopId);
  if (usage.maxProducts !== null && usage.productCount >= usage.maxProducts) {
    throw new ShopError(
      `Your ${usage.planName} plan allows ${usage.maxProducts} products. Ask the platform to upgrade your plan.`,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .insert({
      shop_id: shopId,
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
    })
    .select("id")
    .single();
  if (error) {
    uniqueViolation(error, PRODUCT_UNIQUE);
    fail("Creating product", error);
  }

  const cost = await supabase
    .from("product_costs")
    .insert({ product_id: data.id, shop_id: shopId, cost_price: input.costPrice });
  if (cost.error) fail("Saving cost price", cost.error);

  if (input.trackStock && input.openingStock && input.openingStock > 0) {
    const movement = await supabase.from("inventory_movements").insert({
      shop_id: shopId,
      product_id: data.id,
      movement_type: "purchase",
      quantity_change: input.openingStock,
      note: "Opening stock",
      created_by: actorId,
    });
    if (movement.error) fail("Recording opening stock", movement.error);
  }
  return data.id;
}

export async function updateProduct(
  shopId: string,
  productId: string,
  input: ProductInput,
): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({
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
    })
    .eq("shop_id", shopId)
    .eq("id", productId)
    .select("id")
    .maybeSingle();
  if (error) {
    uniqueViolation(error, PRODUCT_UNIQUE);
    fail("Updating product", error);
  }
  if (!data) throw new ShopError("Product not found");

  const cost = await supabase
    .from("product_costs")
    .upsert({ product_id: productId, shop_id: shopId, cost_price: input.costPrice });
  if (cost.error) fail("Saving cost price", cost.error);
}

export async function deleteProduct(shopId: string, productId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("shop_id", shopId)
    .eq("id", productId)
    .select("name")
    .maybeSingle();
  if (error) fail("Deleting product", error);
  if (!data) throw new ShopError("Product not found");
  return data.name;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
const CATEGORY_UNIQUE = {
  categories_shop_id_name_key: ["name", "A category with this name already exists"],
} satisfies Record<string, [string, string]>;

export async function listCategories(shopId: string): Promise<CategoryRow[]> {
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    supabase.from("categories").select("*").eq("shop_id", shopId).order("name"),
    fetchAll(
      (from, to) =>
        supabase.from("products").select("category_id").eq("shop_id", shopId).range(from, to),
      "Counting products",
    ),
  ]);
  if (categories.error) fail("Loading categories", categories.error);
  return categories.data.map((c) => ({
    ...c,
    productCount: products.filter((p) => p.category_id === c.id).length,
  }));
}

export async function createCategory(shopId: string, name: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .insert({ shop_id: shopId, name })
    .select("id")
    .single();
  if (error) {
    uniqueViolation(error, CATEGORY_UNIQUE);
    fail("Creating category", error);
  }
  return data.id;
}

export async function renameCategory(
  shopId: string,
  categoryId: string,
  name: string,
): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .update({ name })
    .eq("shop_id", shopId)
    .eq("id", categoryId)
    .select("id")
    .maybeSingle();
  if (error) {
    uniqueViolation(error, CATEGORY_UNIQUE);
    fail("Renaming category", error);
  }
  if (!data) throw new ShopError("Category not found");
}

export async function deleteCategory(shopId: string, categoryId: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("shop_id", shopId)
    .eq("id", categoryId)
    .select("id")
    .maybeSingle();
  if (error) fail("Deleting category", error);
  if (!data) throw new ShopError("Category not found");
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export async function listMovements(
  shopId: string,
  { productId, limit = 50 }: { productId?: string; limit?: number } = {},
): Promise<MovementRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("inventory_movements")
    .select(
      "*, product:products(name, unit), creator:profiles!inventory_movements_created_by_fkey(full_name, email)",
    )
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (productId) q = q.eq("product_id", productId);
  const { data, error } = await q;
  if (error) fail("Loading stock movements", error);

  return data.map(({ product, creator, ...m }) => ({
    ...m,
    productName: product?.name ?? "Deleted product",
    unit: product?.unit ?? "",
    createdByName: creator ? creator.full_name || creator.email : null,
  }));
}

export async function recordMovement(
  shopId: string,
  actorId: string,
  input: MovementInput,
): Promise<number> {
  const supabase = await createClient();
  const [product, shop] = await Promise.all([
    supabase
      .from("products")
      .select("id, stock_quantity, track_stock")
      .eq("shop_id", shopId)
      .eq("id", input.productId)
      .maybeSingle(),
    supabase.from("shops").select("allow_negative_stock").eq("id", shopId).single(),
  ]);
  if (product.error) fail("Loading product", product.error);
  if (shop.error) fail("Loading shop", shop.error);
  if (!product.data) throw new ShopError("Product not found", "productId");
  if (!product.data.track_stock)
    throw new ShopError("Stock is not tracked for this product", "productId");

  const current = Number(product.data.stock_quantity);
  const change =
    input.type === "purchase"
      ? input.quantity
      : input.type === "damage"
        ? -input.quantity
        : Math.round((input.quantity - current) * 1000) / 1000;

  if (change === 0)
    throw new ShopError("The counted quantity already matches the stock", "quantity");
  if (!shop.data.allow_negative_stock && current + change < 0) {
    throw new ShopError(`Only ${current} in stock`, "quantity");
  }

  // The database trigger applies the change to products.stock_quantity.
  const { error } = await supabase.from("inventory_movements").insert({
    shop_id: shopId,
    product_id: input.productId,
    movement_type: input.type,
    quantity_change: change,
    note: input.note,
    created_by: actorId,
  });
  if (error) fail("Recording stock movement", error);
  return Math.round((current + change) * 1000) / 1000;
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------
export async function listStaff(shopId: string): Promise<CashierRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, max_discount_percent, created_at")
    .eq("shop_id", shopId)
    .in("role", ["shop_admin", "cashier"])
    .order("role")
    .order("full_name");
  if (error) fail("Loading staff", error);
  return data.map((p) => ({
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    role: p.role as CashierRow["role"],
    isActive: p.is_active,
    maxDiscountPercent: p.max_discount_percent,
    createdAt: p.created_at,
  }));
}

export async function getCashier(shopId: string, cashierId: string): Promise<CashierRow | null> {
  return (await listStaff(shopId)).find((s) => s.id === cashierId && s.role === "cashier") ?? null;
}

/** Confirms (through RLS) that the id is a cashier of this shop before any admin-API call. */
async function assertCashierOfShop(shopId: string, cashierId: string) {
  if (!(await getCashier(shopId, cashierId))) throw new ShopError("Cashier not found");
}

export async function createCashier(shopId: string, input: CreateCashierInput): Promise<string> {
  const usage = await getPlanUsage(shopId);
  if (usage.maxCashiers !== null && usage.cashierCount >= usage.maxCashiers) {
    throw new ShopError(
      `Your ${usage.planName} plan allows ${usage.maxCashiers} cashiers. Ask the platform to upgrade your plan.`,
    );
  }

  // Role, shop and discount limit go in app_metadata, which only the server
  // can set; the database trigger creates the matching profile from it.
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: {
      role: "cashier",
      shop_id: shopId,
      max_discount_percent: input.maxDiscountPercent,
    },
    user_metadata: { full_name: input.fullName },
  });
  if (error || !data.user) {
    if (error && /already|registered|exists/i.test(error.message)) {
      throw new ShopError("An account with this email already exists", "email");
    }
    throw new Error(`Creating cashier account: ${error?.message ?? "no user returned"}`);
  }
  return data.user.id;
}

export async function updateCashier(shopId: string, input: UpdateCashierInput): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      max_discount_percent: input.maxDiscountPercent,
      is_active: input.isActive,
    })
    .eq("shop_id", shopId)
    .eq("id", input.cashierId)
    .eq("role", "cashier")
    .select("id")
    .maybeSingle();
  if (error) fail("Updating cashier", error);
  if (!data) throw new ShopError("Cashier not found");
}

export async function resetCashierPassword(
  shopId: string,
  cashierId: string,
  password: string,
): Promise<void> {
  await assertCashierOfShop(shopId, cashierId);
  const { error } = await createAdminClient().auth.admin.updateUserById(cashierId, { password });
  if (error) throw new Error(`Resetting password: ${error.message}`);
}

export async function deleteCashier(shopId: string, cashierId: string): Promise<string> {
  const cashier = await getCashier(shopId, cashierId);
  if (!cashier) throw new ShopError("Cashier not found");
  // Deleting the auth user removes the profile (cascade); past sales keep a null cashier.
  const { error } = await createAdminClient().auth.admin.deleteUser(cashierId);
  if (error) throw new Error(`Deleting cashier: ${error.message}`);
  return cashier.fullName || cashier.email;
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
const CUSTOMER_UNIQUE = {
  customers_shop_id_phone_key: ["phone", "Another customer already has this phone number"],
} satisfies Record<string, [string, string]>;

export async function listCustomers(shopId: string, search?: string): Promise<CustomerRow[]> {
  const supabase = await createClient();
  const rows = await fetchAll((from, to) => {
    let q = supabase
      .from("customers")
      .select("*, sales(total, status)")
      .eq("shop_id", shopId)
      .order("name")
      .range(from, to);
    const s = search?.trim().replace(/[,()%*]/g, " ");
    if (s) q = q.or(`name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`);
    return q;
  }, "Loading customers");

  return rows.map(({ sales, ...c }) => {
    const done = sales.filter((s) => s.status === "completed");
    return {
      ...c,
      salesCount: done.length,
      totalSpent: Math.round(done.reduce((sum, s) => sum + Number(s.total), 0) * 100) / 100,
    };
  });
}

export async function getCustomer(shopId: string, customerId: string): Promise<CustomerRow | null> {
  return (await listCustomers(shopId)).find((c) => c.id === customerId) ?? null;
}

export async function createCustomer(shopId: string, input: CustomerInput): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({ shop_id: shopId, ...input })
    .select("id")
    .single();
  if (error) {
    uniqueViolation(error, CUSTOMER_UNIQUE);
    fail("Creating customer", error);
  }
  return data.id;
}

export async function updateCustomer(
  shopId: string,
  customerId: string,
  input: CustomerInput,
): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .update(input)
    .eq("shop_id", shopId)
    .eq("id", customerId)
    .select("id")
    .maybeSingle();
  if (error) {
    uniqueViolation(error, CUSTOMER_UNIQUE);
    fail("Updating customer", error);
  }
  if (!data) throw new ShopError("Customer not found");
}

export async function deleteCustomer(shopId: string, customerId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .delete()
    .eq("shop_id", shopId)
    .eq("id", customerId)
    .select("name")
    .maybeSingle();
  if (error) fail("Deleting customer", error);
  if (!data) throw new ShopError("Customer not found");
  return data.name;
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
const CASHIER_EMBED = "cashier:profiles!sales_shop_id_cashier_id_fkey(full_name, email)" as const;

export async function listSales(shopId: string, filter: SaleFilter = {}): Promise<SalePage> {
  const supabase = await createClient();
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 25;

  let q = supabase
    .from("sales")
    .select(`*, ${CASHIER_EMBED}, customer:customers(name)`, { count: "exact" })
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (filter.from) q = q.gte("created_at", filter.from.toISOString());
  if (filter.to) q = q.lte("created_at", filter.to.toISOString());
  if (filter.cashierId) q = q.eq("cashier_id", filter.cashierId);
  if (filter.status) q = q.eq("status", filter.status);

  const { data, count, error } = await q;
  if (error) fail("Loading sales", error);
  return {
    rows: data.map(({ cashier, customer, ...s }) => ({
      ...s,
      cashierName: cashier ? cashier.full_name || cashier.email : null,
      customerName: customer?.name ?? null,
    })),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getSaleDetail(shopId: string, saleId: string): Promise<SaleDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sales")
    .select(
      `*, ${CASHIER_EMBED}, customer:customers(name),
       voider:profiles!sales_voided_by_fkey(full_name, email),
       items:sale_items(*, cost:sale_item_costs(unit_cost))`,
    )
    .eq("shop_id", shopId)
    .eq("id", saleId)
    .maybeSingle();
  if (error) fail("Loading sale", error);
  if (!data) return null;

  const { cashier, customer, voider, items, ...sale } = data;
  return {
    sale,
    items: items.map(({ cost, ...item }) => ({ ...item, unitCost: cost?.unit_cost ?? 0 })),
    cashierName: cashier ? cashier.full_name || cashier.email : null,
    customerName: customer?.name ?? null,
    voidedByName: voider ? voider.full_name || voider.email : null,
  };
}

export async function voidSale(
  shopId: string,
  _actorId: string,
  saleId: string,
  reason: string,
): Promise<string> {
  const supabase = await createClient();
  // void_sale() checks the caller is a Shop Admin of the sale's shop, voids
  // it and returns the stock, all in one transaction.
  const { data, error } = await supabase.rpc("void_sale", { p_sale_id: saleId, p_reason: reason });
  if (error) {
    if (error.code === "P0002") throw new ShopError("Sale not found");
    if (error.code === "22023") throw new ShopError(error.message);
    fail("Voiding sale", error);
  }
  if (data.shop_id !== shopId) throw new Error("void_sale returned a sale from another shop");
  return data.receipt_number;
}

export async function listReportSales(shopId: string, from: Date, to: Date): Promise<ReportSale[]> {
  const supabase = await createClient();
  const rows = await fetchAll(
    (start, end) =>
      supabase
        .from("sales")
        .select(
          `id, created_at, status, payment_method, cashier_id, subtotal, discount_total, tax_total, total,
           ${CASHIER_EMBED},
           items:sale_items(product_id, product_name, quantity, unit_price, discount_amount, tax_amount, cost:sale_item_costs(unit_cost))`,
        )
        .eq("shop_id", shopId)
        .gte("created_at", from.toISOString())
        .lte("created_at", to.toISOString())
        .order("created_at")
        .range(start, end),
    "Loading report data",
  );

  return rows.map((s) => ({
    id: s.id,
    createdAt: s.created_at,
    status: s.status,
    paymentMethod: s.payment_method,
    cashierId: s.cashier_id,
    cashierName: s.cashier ? s.cashier.full_name || s.cashier.email : null,
    subtotal: Number(s.subtotal),
    discountTotal: Number(s.discount_total),
    taxTotal: Number(s.tax_total),
    total: Number(s.total),
    items: s.items.map((i) => ({
      productId: i.product_id,
      productName: i.product_name,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unit_price),
      discount: Number(i.discount_amount),
      tax: Number(i.tax_amount),
      unitCost: Number(i.cost?.unit_cost ?? 0),
    })),
  }));
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function getShop(shopId: string): Promise<Shop> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("shops").select("*").eq("id", shopId).single();
  if (error) fail("Loading shop", error);
  return data;
}

export async function updateShopSettings(shopId: string, input: ShopSettingsInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update({
      name: input.name,
      email: input.email,
      phone: input.phone,
      address: input.address,
      currency: input.currency,
      tax_rate: input.taxRate,
      receipt_footer: input.receiptFooter,
      allow_negative_stock: input.allowNegativeStock,
    })
    .eq("id", shopId);
  if (error) fail("Saving settings", error);
}
