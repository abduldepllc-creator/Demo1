/**
 * Supabase client for Client Components (runs in the browser).
 * Uses the publishable key; every query is limited by RLS to the signed-in
 * user's own shop and role.
 */
import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/config/env";
import type { Database } from "@/types/database";

export function createClient() {
  const { url, key } = getSupabasePublicConfig();
  return createBrowserClient<Database>(url, key);
}
