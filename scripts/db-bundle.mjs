// Joins all migrations into supabase/setup.sql, so a new Supabase project
// needs one paste instead of one per file. Run it after adding a migration:
//   npm run db:bundle
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "../supabase");

export function buildSetup() {
  const files = readdirSync(path.join(folder, "migrations"))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const parts = files.map((file) => {
    const sql = readFileSync(path.join(folder, "migrations", file), "utf8").replaceAll("\r\n", "\n");
    // One transaction around everything: it all works, or nothing changes.
    const body = sql.replace(/^(begin|commit);\n/gm, "").replace(/^notify pgrst.*\n/gm, "");
    return `-- ==================== ${file}\n\n${body.trim()}\n`;
  });
  return `-- K&K Traders: the complete database in one file, for a new Supabase project.
-- Made from the files in supabase/migrations by "npm run db:bundle". Do not edit it.
--
-- Supabase > SQL Editor: paste everything and press Run. Then do the same with
-- supabase/seed.sql if you want the demo products.

begin;

do $$
begin
  if to_regclass('public.store_settings') is not null then
    raise exception 'This database is already set up. Run only the files in supabase/migrations that are new to it.';
  end if;
end;
$$;

${parts.join("\n")}
commit;

-- The Supabase API learns about the new functions at once.
notify pgrst, 'reload schema';
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(folder, "setup.sql"), buildSetup());
  console.log("Wrote supabase/setup.sql");
}
