import { NextResponse, type NextRequest } from "next/server";

const ADMIN_PATH = "/admin-kktraders-pakistan";

/** Sends visitors without a login cookie straight to the login page. The cookie
 *  itself is checked by every admin page and action (see src/lib/auth.ts). */
export function proxy(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === `${ADMIN_PATH}/login`;
  if (isLogin || request.cookies.has("kk-admin")) return NextResponse.next();
  return NextResponse.redirect(new URL(`${ADMIN_PATH}/login`, request.url));
}

export const config = { matcher: "/admin-kktraders-pakistan/:path*" };
