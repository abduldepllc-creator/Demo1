import "server-only";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { callLocalFunction, openLocalDatabase, type DbRole } from "./local-database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (Boolean(url) !== Boolean(publicKey)) {
  throw new Error("Set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, or neither.");
}

export const usesSupabase = Boolean(url);

/** A database error. `code` is the Postgres code, such as 23505 for a duplicate. */
export class DbError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

const connect = (key: string) =>
  createClient(url!, key, { auth: { persistSession: false, autoRefreshToken: false } });

const visitorClient = url && publicKey ? connect(publicKey) : null;
let secretClient: SupabaseClient | undefined;

/** Full access. Only for code that has already checked the admin login. */
export function getSecretClient() {
  if (!secretKey) {
    throw new DbError(
      "SUPABASE_SECRET_KEY is missing. Add it to .env.local and restart; the admin panel needs it.",
    );
  }
  return (secretClient ??= connect(secretKey));
}

export const localFolder = path.join(/*turbopackIgnore: true*/ process.cwd(), ".local-db");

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
  store.__localDb ??= openLocalDatabase(building ? undefined : localFolder);
  return store.__localDb;
}

async function call(role: DbRole, name: string, args: Record<string, unknown>) {
  if (!visitorClient) {
    try {
      return await callLocalFunction(await localDatabase(), name, args, role);
    } catch (error) {
      const { message, code } = error as Error & { code?: string };
      throw new DbError(message, code);
    }
  }
  const client = role === "anon" ? visitorClient : getSecretClient();
  const { data, error } = await client.rpc(name, args);
  if (error?.code === "PGRST202") {
    throw new DbError(
      `The database function "${name}" is missing. Run every file in supabase/migrations in the Supabase SQL editor.`,
    );
  }
  if (error) throw new DbError(error.message, error.code);
  return data;
}

/** Runs a database function with a visitor's rights. */
export async function callDb<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  return (await call("anon", name, args)) as T;
}

/** Runs a database function with full rights. Use `callAdmin` in admin code instead. */
export async function callDbWithSecret<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  return (await call("service_role", name, args)) as T;
}
