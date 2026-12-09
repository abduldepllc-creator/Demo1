/**
 * Single source of truth for who may open which URL.
 * Used by src/proxy.ts (fast redirects), the auth Data Access Layer
 * (src/lib/auth/dal.ts, the real check) and the login action (where to send
 * a user after sign-in).
 */
import type { AppRole } from "@/types/models";

export const LOGIN_PATH = "/login";
export const UNAUTHORIZED_PATH = "/unauthorized";

/** Pages for signed-out visitors. Signed-in users are sent to their home page. */
export const PUBLIC_ROUTES = [LOGIN_PATH, "/forgot-password"] as const;

/** Where each role lands after signing in. */
export const ROLE_HOME: Record<AppRole, string> = {
  super_admin: "/admin/dashboard",
  shop_admin: "/shop/dashboard",
  cashier: "/pos/checkout",
};

/** Area → roles allowed in it. */
export const AREA_ACCESS: readonly { prefix: string; roles: readonly AppRole[] }[] = [
  { prefix: "/admin", roles: ["super_admin"] },
  { prefix: "/shop", roles: ["shop_admin"] },
  { prefix: "/pos", roles: ["cashier", "shop_admin"] },
];

/** "/shop" matches "/shop" and "/shop/products", but not "/shopping". */
export function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some((route) => matchesPrefix(pathname, route));
}

/** Roles allowed on this path, or null if the path is not inside a role area. */
export function getAllowedRoles(pathname: string): readonly AppRole[] | null {
  return AREA_ACCESS.find((area) => matchesPrefix(pathname, area.prefix))?.roles ?? null;
}

export function canAccess(role: AppRole, pathname: string): boolean {
  const allowed = getAllowedRoles(pathname);
  return allowed === null || allowed.includes(role);
}

/**
 * Where to send a user after sign-in. Honours the ?next= page they originally
 * asked for only if it is a safe, same-site path that their role may open.
 * Otherwise it falls back to the role's home page. This blocks open-redirect
 * tricks like ?next=//evil.com.
 */
export function getPostLoginPath(role: AppRole, next: string | null | undefined): string {
  if (
    typeof next === "string" &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\") &&
    !isPublicRoute(next) &&
    getAllowedRoles(next) !== null &&
    canAccess(role, next)
  ) {
    return next;
  }
  return ROLE_HOME[role];
}
