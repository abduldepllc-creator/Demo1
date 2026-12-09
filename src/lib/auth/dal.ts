/**
 * Auth Data Access Layer: the ONLY place the app decides who is signed in
 * and whether they may continue. Works the same in mock and Supabase mode.
 *
 *   getSessionUser()      → SessionUser | null   (no redirects)
 *   requireUser()         → SessionUser, or redirect to /login or /unauthorized
 *   requireRole([...])    → same, plus a role check
 *
 * Call requireRole() in every protected PAGE (and in every Server Action),
 * not only in layouts. Next.js does not re-run layouts on client-side
 * navigation, and a layout cannot stop its pages from rendering.
 *
 * Under Cache Components, anything calling these must sit inside <Suspense>.
 */
import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isMockMode } from "@/config/env";
import { LOGIN_PATH, UNAUTHORIZED_PATH } from "@/constants/routes";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/models";
import { MOCK_SESSION_COOKIE, verifyMockSession } from "./mock-session";
import { findMockUserById } from "./mock-users";
import { getAccessProblem, type SessionUser } from "./types";

async function loadMockUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(MOCK_SESSION_COOKIE)?.value;
  const session = await verifyMockSession(token);
  return session ? findMockUserById(session.sub) : null;
}

async function loadSupabaseUser(): Promise<SessionUser | null> {
  const supabase = await createClient();

  // getClaims() verifies the JWT signature; never trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  // RLS lets every user read their own profile and their own shop row
  // (even when inactive or suspended), so this works in all states.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, shop:shops(id, name, status)")
    .eq("id", userId)
    .maybeSingle();

  // Signed in but no profile = account created without a role. No access.
  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    isActive: profile.is_active,
    shop: profile.shop,
  };
}

/** The signed-in user, or null. Cached for the duration of one request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Session checks compare token expiry with the current time. io() tells
  // Cache Components this is request-time work, so it is never baked into a
  // prerendered page. It resolves immediately during a normal request.
  await io();
  return isMockMode ? loadMockUser() : loadSupabaseUser();
});

/** Signed-in AND allowed to use the app (active account, active shop). */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(LOGIN_PATH);

  const problem = getAccessProblem(user);
  if (problem) redirect(`${UNAUTHORIZED_PATH}?reason=${problem}`);

  return user;
}

/** requireUser() plus a role check. */
export async function requireRole(roles: readonly AppRole[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(`${UNAUTHORIZED_PATH}?reason=role`);
  return user;
}

export type ShopSessionUser = SessionUser & {
  role: "shop_admin" | "cashier";
  shop: NonNullable<SessionUser["shop"]>;
};

/**
 * For Shop Admin / Cashier pages and actions. Same checks as requireRole(),
 * and guarantees a shop. ALWAYS take the shop id from the returned user,
 * never from form data or the URL: that is what keeps each shop's data
 * private even if someone edits a request.
 */
export async function requireShopRole(
  roles: readonly ("shop_admin" | "cashier")[],
): Promise<ShopSessionUser> {
  const user = await requireRole(roles);
  if (!user.shop) redirect(`${UNAUTHORIZED_PATH}?reason=no_shop`);
  return user as ShopSessionUser;
}
