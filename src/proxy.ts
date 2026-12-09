/**
 * Proxy (called "middleware" before Next.js 16): runs before every page.
 *
 * Fast, OPTIMISTIC route protection from the session cookie only, with no
 * database queries (as the Next.js docs recommend):
 *   - signed out on a protected page → /login?next=<page>
 *   - signed in on /login or /       → their role's home page
 *   - wrong role for an area         → /unauthorized
 *
 * It is not the security boundary. Every page re-checks with requireRole()
 * (src/lib/auth/dal.ts), which also catches deactivated users and suspended
 * shops, and the database enforces RLS on every query.
 */
import { NextResponse, type NextRequest } from "next/server";
import { isMockMode } from "@/config/env";
import {
  canAccess,
  getAllowedRoles,
  isPublicRoute,
  LOGIN_PATH,
  ROLE_HOME,
  UNAUTHORIZED_PATH,
} from "@/constants/routes";
import { MOCK_SESSION_COOKIE, verifyMockSession } from "@/lib/auth/mock-session";
import { getSupabaseProxySession, type ProxySession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  let session: ProxySession;
  let response: NextResponse;

  if (isMockMode) {
    const payload = await verifyMockSession(request.cookies.get(MOCK_SESSION_COOKIE)?.value);
    session = payload ? { userId: payload.sub, role: payload.role } : null;
    response = NextResponse.next();
  } else {
    ({ session, response } = await getSupabaseProxySession(request));
  }

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    // Keep any refreshed Supabase auth cookies.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  const role = session?.role ?? null;

  // Signed-out visitors may only see public pages.
  if (!session) {
    if (isPublicRoute(pathname)) return response;
    const loginUrl =
      pathname === "/" ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(pathname + search)}`;
    return redirectTo(loginUrl);
  }

  // Signed in but without a role (Supabase user created without app_metadata):
  // let the page-level check explain the problem.
  if (!role) {
    return pathname === UNAUTHORIZED_PATH || isPublicRoute(pathname)
      ? response
      : redirectTo(`${UNAUTHORIZED_PATH}?reason=role`);
  }

  // Signed-in users skip the login page and the root page.
  if (pathname === "/" || isPublicRoute(pathname)) return redirectTo(ROLE_HOME[role]);

  // Role areas: /admin, /shop, /pos.
  if (getAllowedRoles(pathname) && !canAccess(role, pathname)) {
    return redirectTo(`${UNAUTHORIZED_PATH}?reason=role`);
  }

  return response;
}

export const config = {
  // Run on every page, but skip Next.js internals, API routes (they check auth
  // themselves) and static files such as images and the favicon.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
