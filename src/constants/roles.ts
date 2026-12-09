import type { AppRole } from "@/types/models";

export const ROLES = ["super_admin", "shop_admin", "cashier"] as const satisfies readonly AppRole[];

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  shop_admin: "Shop Admin",
  cashier: "Cashier",
};

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
