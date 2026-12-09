/**
 * ADMIN Supabase client: uses the SECRET key and BYPASSES Row Level Security.
 *
 * Server-only (the "server-only" import makes the build fail if this file is
 * ever imported from browser code). Use it only for actions that a user's own
 * session is not allowed to do, and always check the caller's role first:
 *   - Super Admin creates a shop's first Shop Admin account
 *   - Shop Admin creates / deletes cashier accounts (auth.admin.createUser)
 *
 * Never use it to read or write business data on behalf of a user; use
 * src/lib/supabase/server.ts so RLS applies.
 */
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/config/env";
import type { Database } from "@/types/database";

export function createAdminClient() {
  const { url } = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set. Add it to .env.local (see .env.example).");
  }

  return createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
