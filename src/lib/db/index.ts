import "server-only";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { callLocalFunction, openLocalDatabase } from "./local-database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (Boolean(url) !== Boolean(key)) {
  throw new Error(
    "Set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, or neither.",
  );
}

const supabase =
  url && key
    ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;

// Kept on globalThis so hot reloading does not open the same files twice.
const store = globalThis as typeof globalThis & { __localDb?: Promise<PGlite> };

function localDatabase() {
  if (process.env.VERCEL) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the hosting environment variables. The local test database cannot store orders there.",
    );
  }
  // `next build` uses several processes, and only one may open the files.
  const building = process.env.NEXT_PHASE === "phase-production-build";
  store.__localDb ??= openLocalDatabase(
    building ? undefined : path.join(/*turbopackIgnore: true*/ process.cwd(), ".local-db"),
  );
  return store.__localDb;
}

/** Runs one of the database functions defined in supabase/migrations. */
export async function callDb<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) return (await callLocalFunction(await localDatabase(), name, args)) as T;

  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code === "PGRST202") {
      throw new Error(
        `The database function "${name}" is missing. Run every file in supabase/migrations in the Supabase SQL editor.`,
      );
    }
    throw new Error(error.message);
  }
  return data as T;
}
