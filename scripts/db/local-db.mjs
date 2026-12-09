// Builds an in-memory PostgreSQL 17 database (PGlite) that imitates the parts
// of Supabase our migrations rely on, then applies all migrations + the seed.
//
// Used by:
//   scripts/db/check.mjs          → npm run db:check       (test migrations & RLS offline)
//   scripts/db/generate-mock.mjs  → npm run mock:generate  (rebuild src/lib/mock/data.json)
//
// This is a test double, not Supabase. Real Supabase is the source of truth.

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const SEED_FILE = path.join(ROOT, "supabase", "seed", "seed.sql");

// Minimal stand-in for what Supabase provides before our migrations run:
// API roles, the "auth" schema (users, identities, auth.uid()) and default
// grants that Supabase applies to the public schema.
const SUPABASE_SHIM = /* sql */ `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema extensions;
  create schema auth;

  create table auth.users (
    instance_id uuid,
    id uuid primary key,
    aud varchar(255),
    role varchar(255),
    email varchar(255),
    encrypted_password varchar(255),
    email_confirmed_at timestamptz,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    created_at timestamptz,
    updated_at timestamptz,
    confirmation_token varchar(255),
    email_change varchar(255),
    email_change_token_new varchar(255),
    recovery_token varchar(255)
  );

  create table auth.identities (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    provider_id text not null,
    identity_data jsonb not null,
    provider text not null,
    last_sign_in_at timestamptz,
    created_at timestamptz,
    updated_at timestamptz
  );

  -- Same logic as Supabase's auth.uid()
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(
      coalesce(
        current_setting('request.jwt.claim.sub', true),
        (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')
      ),
      ''
    )::uuid
  $$;

  grant usage on schema public, auth, extensions to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export async function listMigrations() {
  return (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
}

/**
 * @param {{ seed?: boolean, log?: (msg: string) => void }} [options]
 * @returns {Promise<PGlite>}
 */
export async function createLocalDb({ seed = true, log = () => {} } = {}) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_SHIM);

  for (const file of await listMigrations()) {
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration failed: ${file}\n${error.message}`, { cause: error });
    }
    log(`applied  ${file}`);
  }

  if (seed) {
    const sql = await readFile(SEED_FILE, "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Seed failed: supabase/seed/seed.sql\n${error.message}`, { cause: error });
    }
    log("applied  seed/seed.sql");
  }

  return db;
}

/**
 * Run a callback as a signed-in user (or anon if userId is null), the same way
 * PostgREST does: switch role + set JWT claims, inside a transaction that is
 * always rolled back, so tests never affect each other.
 *
 * @template T
 * @param {PGlite} db
 * @param {string | null} userId
 * @param {(tx: import("@electric-sql/pglite").Transaction) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function asUser(db, userId, fn) {
  let result;
  let error;
  try {
    await db.transaction(async (tx) => {
      const role = userId ? "authenticated" : "anon";
      const claims = userId ? JSON.stringify({ sub: userId, role }) : JSON.stringify({ role });
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ""]);
      await tx.exec(`set local role ${role}`);
      try {
        result = await fn(tx);
      } catch (e) {
        error = e;
      }
      await tx.rollback();
    });
  } catch (e) {
    // PGlite may throw when a rolled-back transaction ends; ignore that.
    if (!error && !/rollback|aborted/i.test(String(e?.message))) error = e;
  }
  if (error) throw error;
  return result;
}
