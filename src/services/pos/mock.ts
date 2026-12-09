/**
 * MOCK implementation of the POS services. open_shift / close_shift /
 * create_sale are reproduced rule-for-rule (same checks, same order, same
 * messages, same maths via src/lib/pos/pricing.ts). Cashiers see only their
 * own receipts, like the RLS policy.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { getMockStore, type MockStore } from "@/lib/mock/store";
import {
  exceedsDiscountLimit,
  priceLine,
  roundMoney,
  roundQuantity,
  sumLines,
} from "@/lib/pos/pricing";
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

const now = () => new Date().toISOString();

function activeProfile(db: MockStore, user: PosUser) {
  const profile = db.profiles.find((p) => p.id === user.id && p.is_active);
  const shop = db.shops.find((s) => s.id === user.shop.id);
  if (!profile || (profile.role !== "cashier" && profile.role !== "shop_admin")) {
    throw new PosError("You do not have permission to do this");
  }
  if (!shop || shop.status !== "active" || profile.shop_id !== shop.id) {
    throw new PosError("This shop is suspended");
  }
  return { profile, shop };
}

function toPosShop(shop: MockStore["shops"][number]): PosShop {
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

const openShiftOf = (db: MockStore, userId: string) =>
  db.shifts.find((s) => s.cashier_id === userId && s.status === "open") ?? null;

export async function getPosContext(user: PosUser): Promise<PosContext> {
  const db = getMockStore();
  const { profile, shop } = activeProfile(db, user);
  return {
    shop: toPosShop(shop),
    shift: structuredClone(openShiftOf(db, user.id)),
    maxDiscountPercent: profile.role === "cashier" ? profile.max_discount_percent : 100,
  };
}

export async function listPosProducts(user: PosUser): Promise<PosProduct[]> {
  const db = getMockStore();
  const shop = db.shops.find((s) => s.id === user.shop.id)!;
  return db.products
    .filter((p) => p.shop_id === user.shop.id && p.is_active)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.category_id,
      unit: p.unit,
      price: p.sell_price,
      taxRate: p.tax_rate ?? shop.tax_rate,
      trackStock: p.track_stock,
      stock: p.stock_quantity,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listPosCategories(user: PosUser): Promise<{ id: string; name: string }[]> {
  return getMockStore()
    .categories.filter((c) => c.shop_id === user.shop.id)
    .map((c) => ({ id: c.id, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listPosCustomers(user: PosUser): Promise<PosCustomer[]> {
  return getMockStore()
    .customers.filter((c) => c.shop_id === user.shop.id)
    .map((c) => ({ id: c.id, name: c.name, phone: c.phone }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Shifts (same rules as open_shift / close_shift)
// ---------------------------------------------------------------------------
export async function openShift(user: PosUser, openingCash: number): Promise<Shift> {
  const db = getMockStore();
  const { profile } = activeProfile(db, user);
  if (!(openingCash >= 0)) throw new PosError("Opening cash cannot be negative");
  if (openShiftOf(db, profile.id)) throw new PosError("You already have an open shift");

  const shift: Shift = {
    id: randomUUID(),
    shop_id: user.shop.id,
    cashier_id: profile.id,
    status: "open",
    opening_cash: roundMoney(openingCash),
    expected_cash: null,
    closing_cash: null,
    notes: null,
    opened_at: now(),
    closed_at: null,
    created_at: now(),
    updated_at: now(),
  };
  db.shifts.push(shift);
  return structuredClone(shift);
}

function cashSalesOf(db: MockStore, shiftId: string): number {
  return roundMoney(
    db.sales
      .filter(
        (s) => s.shift_id === shiftId && s.status === "completed" && s.payment_method === "cash",
      )
      .reduce((sum, s) => sum + s.total, 0),
  );
}

export async function closeShift(
  user: PosUser,
  countedCash: number,
  notes: string | null,
): Promise<Shift> {
  const db = getMockStore();
  const { profile } = activeProfile(db, user);
  if (!(countedCash >= 0)) throw new PosError("Counted cash cannot be negative");
  const shift = openShiftOf(db, profile.id);
  if (!shift) throw new PosError("You have no open shift");

  Object.assign(shift, {
    status: "closed",
    closed_at: now(),
    closing_cash: roundMoney(countedCash),
    expected_cash: roundMoney(shift.opening_cash + cashSalesOf(db, shift.id)),
    notes: notes ?? shift.notes,
    updated_at: now(),
  });
  return structuredClone(shift);
}

function summarizeShift(db: MockStore, shift: Shift): ShiftSummary {
  const sales = db.sales.filter((s) => s.shift_id === shift.id);
  const completed = sales.filter((s) => s.status === "completed");
  const byMethod = { cash: 0, card: 0, mobile: 0, other: 0 };
  for (const s of completed)
    byMethod[s.payment_method] = roundMoney(byMethod[s.payment_method] + s.total);
  const cashSales = cashSalesOf(db, shift.id);
  return {
    shift: structuredClone(shift),
    salesCount: completed.length,
    voidedCount: sales.length - completed.length,
    cashSales,
    byMethod,
    expectedCash: shift.expected_cash ?? roundMoney(shift.opening_cash + cashSales),
  };
}

export async function getShiftSummary(user: PosUser): Promise<ShiftSummary | null> {
  const db = getMockStore();
  const shift = openShiftOf(db, user.id);
  return shift ? summarizeShift(db, shift) : null;
}

export async function listMyShifts(user: PosUser, limit = 10): Promise<ShiftSummary[]> {
  const db = getMockStore();
  return db.shifts
    .filter((s) => s.cashier_id === user.id && s.shop_id === user.shop.id)
    .sort((a, b) => b.opened_at.localeCompare(a.opened_at))
    .slice(0, limit)
    .map((s) => summarizeShift(db, s));
}

// ---------------------------------------------------------------------------
// Sale (same rules, order and messages as create_sale)
// ---------------------------------------------------------------------------
export async function createSale(user: PosUser, request: SaleRequest): Promise<Sale> {
  const db = getMockStore();
  const { profile, shop } = activeProfile(db, user);

  if (request.items.length === 0) throw new PosError("A sale needs at least one item");

  const shift = openShiftOf(db, profile.id);
  if (!shift && profile.role === "cashier") throw new PosError("Open a shift before making sales");

  if (
    request.customerId &&
    !db.customers.some((c) => c.id === request.customerId && c.shop_id === shop.id)
  ) {
    throw new PosError("Customer not found");
  }

  // Validate everything BEFORE changing anything: the database does all of
  // this inside one transaction, so a failure there changes nothing either.
  const stockLeft = new Map<string, number>();
  const priced = [...request.items]
    // Byte order, like ORDER BY on a uuid column (not locale order).
    .sort((a, b) => (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0))
    .map((item) => {
      if (!(item.quantity > 0)) throw new PosError("Quantity must be greater than 0");
      if (item.discountAmount < 0) throw new PosError("Discount cannot be negative");

      const product = db.products.find((p) => p.id === item.productId && p.shop_id === shop.id);
      if (!product || !product.is_active)
        throw new PosError(`Product is not available: ${item.productId}`);

      const available = stockLeft.get(product.id) ?? product.stock_quantity;
      if (product.track_stock && !shop.allow_negative_stock && available < item.quantity) {
        throw new PosError(`Not enough stock for "${product.name}" (available: ${available})`);
      }
      stockLeft.set(product.id, available - item.quantity);

      const line = priceLine(
        product.sell_price,
        item.quantity,
        item.discountAmount,
        product.tax_rate ?? shop.tax_rate,
      );
      if (line.discount > line.gross) {
        throw new PosError(`Discount on "${product.name}" is larger than its price`);
      }
      if (
        profile.role === "cashier" &&
        exceedsDiscountLimit(line.gross, line.discount, profile.max_discount_percent)
      ) {
        throw new PosError(
          `Discount on "${product.name}" exceeds your limit of ${profile.max_discount_percent}%`,
        );
      }
      return { product, quantity: roundQuantity(item.quantity), line };
    });

  const totals = sumLines(priced.map((p) => p.line));
  const amountPaid = roundMoney(request.amountPaid);
  if (!(amountPaid >= totals.total)) {
    throw new PosError(
      `Amount paid (${request.amountPaid}) is less than the total (${totals.total})`,
    );
  }

  // All checks passed: write the sale.
  const receiptNo = shop.next_receipt_number;
  shop.next_receipt_number += 1;
  const sale: Sale = {
    id: randomUUID(),
    shop_id: shop.id,
    receipt_number: `${shop.receipt_prefix}-${String(receiptNo).padStart(6, "0")}`,
    cashier_id: profile.id,
    shift_id: shift?.id ?? null,
    customer_id: request.customerId,
    status: "completed",
    payment_method: request.paymentMethod,
    subtotal: totals.subtotal,
    discount_total: totals.discountTotal,
    tax_total: totals.taxTotal,
    total: totals.total,
    amount_paid: amountPaid,
    change_due: roundMoney(amountPaid - totals.total),
    notes: request.notes,
    voided_at: null,
    voided_by: null,
    void_reason: null,
    created_at: now(),
  };
  db.sales.push(sale);

  for (const { product, quantity, line } of priced) {
    const itemId = randomUUID();
    db.sale_items.push({
      id: itemId,
      sale_id: sale.id,
      shop_id: shop.id,
      product_id: product.id,
      product_name: product.name,
      unit_price: product.sell_price,
      quantity,
      discount_amount: line.discount,
      tax_rate: line.taxRate,
      tax_amount: line.tax,
      line_total: line.lineTotal,
      created_at: sale.created_at,
    });
    db.sale_item_costs.push({
      sale_item_id: itemId,
      shop_id: shop.id,
      unit_cost: db.product_costs.find((c) => c.product_id === product.id)?.cost_price ?? 0,
    });
    if (product.track_stock) {
      db.inventory_movements.push({
        id: randomUUID(),
        shop_id: shop.id,
        product_id: product.id,
        movement_type: "sale",
        quantity_change: -quantity,
        sale_id: sale.id,
        note: null,
        created_by: profile.id,
        created_at: sale.created_at,
      });
      product.stock_quantity = roundQuantity(product.stock_quantity - quantity);
    }
  }
  return structuredClone(sale);
}

// ---------------------------------------------------------------------------
// Receipts (cashiers: own sales only, like RLS)
// ---------------------------------------------------------------------------
const visibleTo = (user: PosUser) => (s: Sale) =>
  s.shop_id === user.shop.id && (user.role === "shop_admin" || s.cashier_id === user.id);

const nameOf = (db: MockStore, id: string | null) => {
  const p = id ? db.profiles.find((x) => x.id === id) : undefined;
  return p ? p.full_name || p.email : null;
};

export async function listRecentReceipts(user: PosUser, limit = 50): Promise<ReceiptRow[]> {
  const db = getMockStore();
  return db.sales
    .filter(visibleTo(user))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((s) => ({
      id: s.id,
      receipt_number: s.receipt_number,
      created_at: s.created_at,
      total: s.total,
      payment_method: s.payment_method,
      status: s.status,
      cashierName: nameOf(db, s.cashier_id),
      itemCount: db.sale_items.filter((i) => i.sale_id === s.id).length,
    }));
}

export async function getReceipt(user: PosUser, saleId: string): Promise<Receipt | null> {
  const db = getMockStore();
  const sale = db.sales.find((s) => s.id === saleId);
  if (!sale || !visibleTo(user)(sale)) return null;
  const shop = db.shops.find((s) => s.id === sale.shop_id)!;
  return {
    sale: structuredClone(sale),
    items: db.sale_items
      .filter((i) => i.sale_id === saleId)
      .map((i) => ({
        id: i.id,
        product_name: i.product_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        discount_amount: i.discount_amount,
        tax_rate: i.tax_rate,
        tax_amount: i.tax_amount,
        line_total: i.line_total,
      })),
    cashierName: nameOf(db, sale.cashier_id),
    customerName: db.customers.find((c) => c.id === sale.customer_id)?.name ?? null,
    shop: toPosShop(shop),
  };
}
