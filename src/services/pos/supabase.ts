/**
 * SUPABASE implementation of the POS services.
 *
 * Shifts and sales go through the database functions open_shift(),
 * close_shift() and create_sale(), which check the caller, prices, stock and
 * discount limits in one transaction. Reads use the user's session, so a
 * cashier only ever gets their own shifts and receipts (RLS), and product
 * queries select explicit columns that never include cost.
 */
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { roundMoney } from "@/lib/pos/pricing";
import type { Sale, Shift } from "@/types/models";
import {
  PosError,
  type PosContext,
  type PosCustomer,
  type PosProduct,
  type PosShop,
  type PosUser,
  type Receipt,
  type ReceiptRow,
  type SaleRequest,
  type ShiftSummary,
} from "./types";

type DbError = { message: string; code?: string };

/** Errors raised on purpose by the database functions → shown to the user. */
const USER_ERROR_CODES = new Set(["22023", "23505", "28000", "42501", "P0002"]);

function fail(context: string, error: DbError): never {
  if (error.code && USER_ERROR_CODES.has(error.code)) throw new PosError(error.message);
  throw new Error(`${context}: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}

const SHOP_COLUMNS =
  "id, name, currency, address, phone, receipt_footer, allow_negative_stock, tax_rate" as const;

function toPosShop(shop: {
  id: string;
  name: string;
  currency: string;
  address: string | null;
  phone: string | null;
  receipt_footer: string | null;
  allow_negative_stock: boolean;
}): PosShop {
  return {
    id: shop.id,
    name: shop.name,
    currency: shop.currency,
    address: shop.address,
    phone: shop.phone,
    receiptFooter: shop.receipt_footer,
    allowNegativeStock: shop.allow_negative_stock,
  };
}

export async function getPosContext(user: PosUser): Promise<PosContext> {
  const supabase = await createClient();
  const [shop, profile, shift] = await Promise.all([
    supabase.from("shops").select(SHOP_COLUMNS).eq("id", user.shop.id).single(),
    supabase.from("profiles").select("role, max_discount_percent").eq("id", user.id).single(),
    supabase
      .from("shifts")
      .select("*")
      .eq("cashier_id", user.id)
      .eq("status", "open")
      .maybeSingle(),
  ]);
  if (shop.error) fail("Loading shop", shop.error);
  if (profile.error) fail("Loading profile", profile.error);
  if (shift.error) fail("Loading shift", shift.error);
  return {
    shop: toPosShop(shop.data),
    shift: shift.data,
    maxDiscountPercent:
      profile.data.role === "cashier" ? Number(profile.data.max_discount_percent) : 100,
  };
}

export async function listPosProducts(user: PosUser): Promise<PosProduct[]> {
  const supabase = await createClient();
  const [shop, products] = await Promise.all([
    supabase.from("shops").select("tax_rate").eq("id", user.shop.id).single(),
    // Explicit columns: cost lives in another table, but list them anyway so
    // nothing unexpected is ever sent to the till.
    supabase
      .from("products")
      .select(
        "id, name, sku, barcode, category_id, unit, sell_price, tax_rate, track_stock, stock_quantity",
      )
      .eq("shop_id", user.shop.id)
      .eq("is_active", true)
      .order("name")
      .limit(5000),
  ]);
  if (shop.error) fail("Loading shop", shop.error);
  if (products.error) fail("Loading products", products.error);
  return products.data.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode,
    categoryId: p.category_id,
    unit: p.unit,
    price: Number(p.sell_price),
    taxRate: Number(p.tax_rate ?? shop.data.tax_rate),
    trackStock: p.track_stock,
    stock: Number(p.stock_quantity),
  }));
}

export async function listPosCategories(user: PosUser): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name")
    .eq("shop_id", user.shop.id)
    .order("name");
  if (error) fail("Loading categories", error);
  return data;
}

export async function listPosCustomers(user: PosUser): Promise<PosCustomer[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("id, name, phone")
    .eq("shop_id", user.shop.id)
    .order("name")
    .limit(2000);
  if (error) fail("Loading customers", error);
  return data;
}

export async function openShift(_user: PosUser, openingCash: number): Promise<Shift> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_shift", { p_opening_cash: openingCash });
  if (error) fail("Opening shift", error);
  return data;
}

export async function closeShift(
  _user: PosUser,
  countedCash: number,
  notes: string | null,
): Promise<Shift> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_shift", {
    p_counted_cash: countedCash,
    ...(notes ? { p_notes: notes } : {}),
  });
  if (error) fail("Closing shift", error);
  return data;
}

async function summarize(shifts: Shift[]): Promise<ShiftSummary[]> {
  if (shifts.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sales")
    .select("shift_id, status, payment_method, total")
    .in(
      "shift_id",
      shifts.map((s) => s.id),
    );
  if (error) fail("Loading shift sales", error);

  return shifts.map((shift) => {
    const sales = data.filter((s) => s.shift_id === shift.id);
    const completed = sales.filter((s) => s.status === "completed");
    const byMethod = { cash: 0, card: 0, mobile: 0, other: 0 };
    for (const s of completed)
      byMethod[s.payment_method] = roundMoney(byMethod[s.payment_method] + Number(s.total));
    return {
      shift,
      salesCount: completed.length,
      voidedCount: sales.length - completed.length,
      cashSales: byMethod.cash,
      byMethod,
      expectedCash: shift.expected_cash ?? roundMoney(Number(shift.opening_cash) + byMethod.cash),
    };
  });
}

export async function getShiftSummary(user: PosUser): Promise<ShiftSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .select("*")
    .eq("cashier_id", user.id)
    .eq("status", "open")
    .maybeSingle();
  if (error) fail("Loading shift", error);
  return data ? (await summarize([data]))[0] : null;
}

export async function listMyShifts(user: PosUser, limit = 10): Promise<ShiftSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .select("*")
    .eq("shop_id", user.shop.id)
    .eq("cashier_id", user.id)
    .order("opened_at", { ascending: false })
    .limit(limit);
  if (error) fail("Loading shifts", error);
  return summarize(data);
}

export async function createSale(_user: PosUser, request: SaleRequest): Promise<Sale> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_sale", {
    p_items: request.items.map((i) => ({
      product_id: i.productId,
      quantity: i.quantity,
      discount_amount: i.discountAmount,
    })),
    p_payment_method: request.paymentMethod,
    p_amount_paid: request.amountPaid,
    ...(request.customerId ? { p_customer_id: request.customerId } : {}),
    ...(request.notes ? { p_notes: request.notes } : {}),
  });
  if (error) fail("Creating sale", error);
  return data;
}

const CASHIER = "cashier:profiles!sales_shop_id_cashier_id_fkey(full_name, email)" as const;

export async function listRecentReceipts(user: PosUser, limit = 50): Promise<ReceiptRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("sales")
    .select(
      `id, receipt_number, created_at, total, payment_method, status, ${CASHIER}, items:sale_items(id)`,
    )
    .eq("shop_id", user.shop.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  // RLS already limits cashiers to their own sales; filter explicitly too.
  if (user.role === "cashier") q = q.eq("cashier_id", user.id);
  const { data, error } = await q;
  if (error) fail("Loading receipts", error);
  return data.map(({ cashier, items, ...s }) => ({
    ...s,
    total: Number(s.total),
    cashierName: cashier ? cashier.full_name || cashier.email : null,
    itemCount: items.length,
  }));
}

export async function getReceipt(user: PosUser, saleId: string): Promise<Receipt | null> {
  const supabase = await createClient();
  let q = supabase
    .from("sales")
    .select(
      // No sale_item_costs here: receipts are visible to cashiers.
      `*, ${CASHIER}, customer:customers(name),
       items:sale_items(id, product_name, quantity, unit_price, discount_amount, tax_rate, tax_amount, line_total)`,
    )
    .eq("shop_id", user.shop.id)
    .eq("id", saleId);
  if (user.role === "cashier") q = q.eq("cashier_id", user.id);
  const [sale, shop] = await Promise.all([
    q.maybeSingle(),
    supabase.from("shops").select(SHOP_COLUMNS).eq("id", user.shop.id).single(),
  ]);
  if (sale.error) fail("Loading receipt", sale.error);
  if (shop.error) fail("Loading shop", shop.error);
  if (!sale.data) return null;

  const { cashier, customer, items, ...rest } = sale.data;
  return {
    sale: rest,
    items,
    cashierName: cashier ? cashier.full_name || cashier.email : null,
    customerName: customer?.name ?? null,
    shop: toPosShop(shop.data),
  };
}
