import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

/**
 * A real Postgres that runs inside Node, for development without Supabase.
 * It is built from the same files you run in the Supabase SQL editor, so a
 * migration that works here works there too.
 */

/** Roles that exist in every Supabase project but not in plain Postgres. */
const SUPABASE_ROLES = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
`;

export function readSqlFiles(root = process.cwd()): string[] {
  const dir = path.join(/*turbopackIgnore: true*/ root, "supabase");
  const migrations = readdirSync(path.join(dir, "migrations"))
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => path.join(dir, "migrations", file));
  return [...migrations, path.join(dir, "seed.sql")].map((file) => readFileSync(file, "utf8"));
}

/** Opens the database. Without a folder it lives in memory only. */
export async function openLocalDatabase(folder?: string): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  const files = readSqlFiles();

  if (!folder) {
    const db = await PGlite.create();
    await build(db, files);
    return db;
  }

  // The marker is written last, so a half-built database is never reused.
  const marker = path.join(/*turbopackIgnore: true*/ folder, "sql-version");
  const version = createHash("sha256").update(files.join("\n")).digest("hex");
  const current = existsSync(marker) && readFileSync(marker, "utf8") === version;
  if (!current) {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
  }

  const db = await PGlite.create(path.join(folder, "data"));
  if (!current) {
    await build(db, files);
    writeFileSync(marker, version);
    console.log("[local-db] Built a fresh test database from supabase/*.sql");
  }
  return db;
}

async function build(db: PGlite, files: string[]) {
  await db.exec(SUPABASE_ROLES);
  for (const sql of files) await db.exec(sql);
}

/** Calls a function as the `anon` role, exactly like the Supabase API does. */
export async function callLocalFunction(
  db: PGlite,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const entries = Object.entries(args).filter(([, value]) => value !== undefined);
  const params = entries.map(([key], index) => `${key} => $${index + 1}`).join(", ");
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    const { rows } = await tx.query<{ result: unknown }>(
      `select public.${name}(${params}) as result`,
      entries.map(([, value]) => value),
    );
    return rows[0]?.result ?? null;
  });
}
