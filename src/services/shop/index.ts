/**
 * Shop Admin data access: one API, mock or Supabase depending on the env.
 *
 * These functions do NOT check permissions. Callers must call
 * requireShopRole([...]) first and pass `user.shop.id`, never a shop id from
 * the request. (In Supabase mode RLS enforces the same rules again.)
 */
import "server-only";
import { isMockMode } from "@/config/env";
import * as mock from "./mock";
import * as supabase from "./supabase";

const impl: typeof mock = isMockMode ? mock : supabase;

export const {
  getPlanUsage,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  listCategories,
  createCategory,
  renameCategory,
  deleteCategory,
  listMovements,
  recordMovement,
  listStaff,
  getCashier,
  createCashier,
  updateCashier,
  resetCashierPassword,
  deleteCashier,
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  listSales,
  getSaleDetail,
  voidSale,
  listReportSales,
  getShop,
  updateShopSettings,
} = impl;

export * from "./types";
