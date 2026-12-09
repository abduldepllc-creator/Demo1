import { UserError } from "@/lib/errors";
import type {
  Category,
  Customer,
  InventoryMovement,
  Product,
  Sale,
  SaleItem,
  SaleStatus,
} from "@/types/models";

export type ProductRow = Product & { categoryName: string | null; costPrice: number };

export type ProductFilter = {
  search?: string;
  categoryId?: string;
  /** "active" (default) | "inactive" | "all" */
  status?: "active" | "inactive" | "all";
  lowStockOnly?: boolean;
};

export type CategoryRow = Category & { productCount: number };

export type MovementRow = InventoryMovement & {
  productName: string;
  unit: string;
  createdByName: string | null;
};

export type CashierRow = {
  id: string;
  fullName: string;
  email: string;
  role: "shop_admin" | "cashier";
  isActive: boolean;
  maxDiscountPercent: number;
  createdAt: string;
};

export type PlanUsage = {
  planName: string | null;
  maxCashiers: number | null;
  maxProducts: number | null;
  cashierCount: number;
  productCount: number;
};

export type CustomerRow = Customer & { salesCount: number; totalSpent: number };

export type SaleRow = Sale & { cashierName: string | null; customerName: string | null };

export type SaleFilter = {
  from?: Date;
  to?: Date;
  cashierId?: string;
  status?: SaleStatus;
  page?: number;
  pageSize?: number;
};

export type SalePage = { rows: SaleRow[]; total: number; page: number; pageSize: number };

export type SaleDetail = {
  sale: Sale;
  items: (SaleItem & { unitCost: number })[];
  cashierName: string | null;
  customerName: string | null;
  voidedByName: string | null;
};

/** A user-facing failure in the shop services. Anything else is a bug. */
export class ShopError extends UserError {}
