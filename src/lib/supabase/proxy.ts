/**
 * Supabase session handling for src/proxy.ts.
 *
 * Refreshes the user's auth token if needed (writing new cookies onto the
 * response), then reads the verified JWT claims. The role comes from
 * app_metadata, which only the server can set, so no database query is
 * needed on every request.
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "@/config/env";
import { isAppRole } from "@/constants/roles";
import type { Database } from "@/types/database";
import type { AppRole } from "@/types/models";

export type ProxySession = { userId: string; role: AppRole | null } | null;

export async function getSupabaseProxySession(request: NextRequest): Promise<{
  session: ProxySession;
  /** Response carrying any refreshed auth cookies. Return it, or copy its cookies. */
  response: NextResponse;
}> {
  const { url, key } = getSupabasePublicConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers ?? {})) {
          response.headers.set(name, value);
        }
      },
    },
  });

  // Do not run other code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) return { session: null, response };

  const role = claims.app_metadata?.role;
  return { session: { userId: claims.sub, role: isAppRole(role) ? role : null }, response };
}
