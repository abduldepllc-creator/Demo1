/**
 * Platform (Super Admin) data access. Pages and actions import from here and
 * never care whether the app runs on mock data or Supabase.
 *
 * These functions do NOT check permissions. Callers must call
 * requireRole(["super_admin"]) first. (In Supabase mode RLS enforces it again.)
 */
import "server-only";
import { isMockMode } from "@/config/env";
import * as mock from "./mock";
import * as supabase from "./supabase";

const impl = isMockMode ? mock : supabase;

export const listShopStats = impl.listShopStats;
export const getShopDetail = impl.getShopDetail;
export const listPlans = impl.listPlans;
export const listActivity = impl.listActivity;
export const logActivity = impl.logActivity;
export const createShop = impl.createShop;
export const setShopStatus = impl.setShopStatus;
export const deleteShop = impl.deleteShop;
export const updateSubscription = impl.updateSubscription;
export const resetOwnerPassword = impl.resetOwnerPassword;

export * from "./types";
