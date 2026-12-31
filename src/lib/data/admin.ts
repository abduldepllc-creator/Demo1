import "server-only";
import { requireAdmin } from "@/lib/auth";
import { callDbWithSecret } from "@/lib/db";
import type {
  AdminOrder,
  AdminProduct,
  CustomerRow,
  Dashboard,
  FoundVariant,
  InventoryRow,
  OrderRow,
  Page,
  Profit,
  ProductRow,
  Pulse,
  SettingsRow,
  StockRequestRow,
} from "@/types/admin";
import type { OrderStatus } from "@/types";

/** The only way admin code reaches the database. It checks the login on every
 *  call, so a page or action cannot forget to. */
export async function callAdmin<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  await requireAdmin();
  return callDbWithSecret<T>(name, args);
}

export const ADMIN_PAGE_SIZE = 25;
const offset = (page: number) => (page - 1) * ADMIN_PAGE_SIZE;

export type AdminTable =
  | "categories"
  | "coupons"
  | "popups"
  | "banners"
  | "reviews"
  | "contact_messages"
  | "subscribers"
  | "stock_requests";

export const getPulse = () => callAdmin<Pulse>("admin_pulse");
export const getDashboard = (days: number) => callAdmin<Dashboard>("admin_dashboard", { p_days: days });
export const getProfit = (days: number, delivered: boolean) =>
  callAdmin<Profit>("admin_profit", { p_days: days, p_delivered: delivered });
export const getSettings = () => callAdmin<SettingsRow>("admin_settings");

export function listRows<T>(
  table: AdminTable,
  options: { search?: string; filter?: string; value?: string; page?: number; all?: boolean } = {},
) {
  return callAdmin<Page<T>>("admin_list", {
    p_table: table,
    p_search: options.search,
    p_filter: options.filter,
    p_value: options.value,
    p_limit: options.all ? 5000 : ADMIN_PAGE_SIZE,
    p_offset: options.all ? 0 : offset(options.page ?? 1),
  });
}

export function getOrders(options: { status?: string; search?: string; page?: number; all?: boolean }) {
  return callAdmin<Page<OrderRow> & { counts: Partial<Record<OrderStatus, number>> }>("admin_orders", {
    p_status: options.status,
    p_search: options.search,
    p_limit: options.all ? 5000 : ADMIN_PAGE_SIZE,
    p_offset: options.all ? 0 : offset(options.page ?? 1),
  });
}

export const getAdminOrder = (id: string) => callAdmin<AdminOrder | null>("admin_order", { p_id: id });

export const findVariants = (search: string) =>
  callAdmin<FoundVariant[]>("admin_find_variants", { p_search: search });

export function getStockRequests(options: { search?: string; page: number }) {
  return callAdmin<Page<StockRequestRow>>("admin_stock_requests", {
    p_search: options.search,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset(options.page),
  });
}

export function getAdminProducts(options: {
  search?: string;
  category?: string;
  status?: string;
  page: number;
}) {
  return callAdmin<Page<ProductRow>>("admin_products", {
    p_search: options.search,
    p_category: options.category,
    p_status: options.status,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset(options.page),
  });
}

export const getAdminProduct = (id: string) => callAdmin<AdminProduct | null>("admin_product", { p_id: id });

export function getInventory(options: { search?: string; low: boolean; page: number }) {
  return callAdmin<Page<InventoryRow>>("admin_inventory", {
    p_search: options.search,
    p_low: options.low,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset(options.page),
  });
}

export function getCustomers(options: { search?: string; page?: number; all?: boolean }) {
  return callAdmin<Page<CustomerRow>>("admin_customers", {
    p_search: options.search,
    p_limit: options.all ? 5000 : ADMIN_PAGE_SIZE,
    p_offset: options.all ? 0 : offset(options.page ?? 1),
  });
}
