/**
 * POS data access: one API, mock or Supabase depending on the env.
 *
 * Callers must call requireShopRole(["cashier", "shop_admin"]) first and pass
 * the returned session user, never ids taken from the request.
 */
import "server-only";
import { isMockMode } from "@/config/env";
import * as mock from "./mock";
import * as supabase from "./supabase";

const impl: typeof mock = isMockMode ? mock : supabase;

export const {
  getPosContext,
  listPosProducts,
  listPosCategories,
  listPosCustomers,
  openShift,
  closeShift,
  getShiftSummary,
  listMyShifts,
  createSale,
  listRecentReceipts,
  getReceipt,
} = impl;

export * from "./types";
