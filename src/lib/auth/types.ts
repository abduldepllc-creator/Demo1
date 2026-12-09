import type { AppRole, ShopStatus } from "@/types/models";

/**
 * The signed-in user, as the app sees it. Deliberately narrow: only what pages
 * need, never tokens or password data. Same shape in mock and Supabase mode.
 */
export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  isActive: boolean;
  /** null for the Super Admin, who belongs to no shop. */
  shop: { id: string; name: string; status: ShopStatus } | null;
};

/** Why a signed-in user is blocked even though their login is valid. */
export type AccessProblem = "inactive" | "shop_suspended" | "no_shop";

export function getAccessProblem(user: SessionUser): AccessProblem | null {
  if (!user.isActive) return "inactive";
  if (user.role === "super_admin") return null;
  if (!user.shop) return "no_shop";
  if (user.shop.status !== "active") return "shop_suspended";
  return null;
}

export const ACCESS_PROBLEM_MESSAGES: Record<AccessProblem, string> = {
  inactive: "Your account has been deactivated. Please contact your shop administrator.",
  shop_suspended:
    "This shop's access has been suspended. Please contact the platform administrator.",
  no_shop: "Your account is not linked to a shop. Please contact the platform administrator.",
};
