import { UserError } from "@/lib/errors";
import type { PaymentMethod, Sale, SaleItem, Shift } from "@/types/models";

/**
 * A product as the till sees it. Deliberately has NO cost field: cost and
 * profit must never reach a cashier's browser.
 */
export type PosProduct = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  categoryId: string | null;
  unit: string;
  price: number;
  /** Effective rate: the product's own rate, or the shop default. */
  taxRate: number;
  trackStock: boolean;
  stock: number;
};

export type PosShop = {
  id: string;
  name: string;
  currency: string;
  address: string | null;
  phone: string | null;
  receiptFooter: string | null;
  allowNegativeStock: boolean;
};

export type PosContext = {
  shop: PosShop;
  /** The signed-in user's open shift, if any. */
  shift: Shift | null;
  /** Cashier's discount limit in %; Shop Admins have no limit (100). */
  maxDiscountPercent: number;
};

export type PosCustomer = { id: string; name: string; phone: string | null };

export type SaleRequest = {
  items: { productId: string; quantity: number; discountAmount: number }[];
  paymentMethod: PaymentMethod;
  amountPaid: number;
  customerId: string | null;
  notes: string | null;
};

export type ShiftSummary = {
  shift: Shift;
  salesCount: number;
  voidedCount: number;
  cashSales: number;
  /** Totals per payment method (completed sales). */
  byMethod: Record<PaymentMethod, number>;
  expectedCash: number;
};

/** Receipt data. Contains no cost or profit (cashiers can view receipts). */
export type Receipt = {
  sale: Sale;
  items: Pick<
    SaleItem,
    | "id"
    | "product_name"
    | "quantity"
    | "unit_price"
    | "discount_amount"
    | "tax_rate"
    | "tax_amount"
    | "line_total"
  >[];
  cashierName: string | null;
  customerName: string | null;
  shop: PosShop;
};

export type ReceiptRow = Pick<
  Sale,
  "id" | "receipt_number" | "created_at" | "total" | "payment_method" | "status"
> & { cashierName: string | null; itemCount: number };

/** A user-facing failure at the till (no shift, not enough stock, …). */
export class PosError extends UserError {}

/** The signed-in user, as the POS services need it. */
export type PosUser = { id: string; role: "shop_admin" | "cashier"; shop: { id: string } };
