// Checks the connection to Supabase and says what to do when something is wrong.
//   npm run db:check
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const env = process.env;
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secretKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

let failed = false;
const ok = (text) => console.log(`  OK     ${text}`);
const note = (text) => console.log(`  NOTE   ${text}`);
const bad = (text, fix) => {
  failed = true;
  console.log(`  WRONG  ${text}\n         ${fix}`);
};
const finish = () => {
  console.log(failed ? "\nNot ready yet. Fix the lines marked WRONG and run this again.\n" : "\nReady.\n");
  process.exitCode = failed ? 1 : 0;
};
const MIGRATIONS = "Run supabase/setup.sql in the SQL Editor, or the newest files in supabase/migrations.";

/** "secret", "public" or null when the kind cannot be read from the key. */
function kindOf(key) {
  if (key.startsWith("sb_secret_")) return "secret";
  if (key.startsWith("sb_publishable_")) return "public";
  try {
    const { role } = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString());
    return role === "service_role" ? "secret" : role === "anon" ? "public" : null;
  } catch {
    return null;
  }
}

async function check() {
  console.log("\nChecking the Supabase connection\n");
  if (!url && !publicKey) {
    note("Supabase is not set up in .env.local. The website uses its built-in test database.");
    return;
  }
  if (!url || !publicKey) {
    return bad(
      "Only one of the two public values is filled in.",
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
    );
  }
  if (!/^https?:\/\/[^/]+\/?$/.test(url)) {
    return bad("The project URL is not right.", "It looks like https://abcdefgh.supabase.co, with nothing after it.");
  }
  if (kindOf(publicKey) === "secret") {
    return bad(
      "The SECRET key is in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, where every visitor could read it.",
      "Put the publishable key there. If the website was online like this, replace the secret key in Supabase.",
    );
  }

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const visitor = createClient(url, publicKey, options);
  const settings = await visitor.rpc("get_store_settings");
  if (settings.error) {
    const { code, message } = settings.error;
    if (code === "PGRST202") return bad("The database is empty.", MIGRATIONS);
    if (/fetch failed/i.test(message)) {
      return bad("Supabase cannot be reached.", "Check the project URL, your internet, and that the project is not paused.");
    }
    return bad(`Supabase refused the publishable key: ${message}`, "Copy it again from Project Settings > API Keys.");
  }
  ok("The project answers and the publishable key works.");

  // A made-up order: nothing is changed, but the function has to exist.
  const newest = await visitor.rpc("mark_whatsapp_order", { p_token: crypto.randomUUID() });
  if (newest.error) bad(`The database is not up to date: ${newest.error.message}`, MIGRATIONS);
  else ok("The database is complete.");

  const products = await visitor.rpc("get_products", { p_limit: 1 });
  if (products.error) bad(`Products cannot be read: ${products.error.message}`, MIGRATIONS);
  else if (products.data.total === 0) note("There are no products yet. Run supabase/seed.sql for demo products.");
  else ok(`The shop shows ${products.data.total} products.`);

  const refused = [
    await visitor.rpc("admin_settings"),
    await visitor.from("orders").select("id").limit(1),
    await visitor.from("coupons").select("id").limit(1),
  ];
  if (refused.every(({ error }) => error)) ok("Visitors cannot open orders, coupons or admin functions.");
  else bad("Visitors can read private data.", "Do not go online. " + MIGRATIONS);

  if (!secretKey) {
    bad("SUPABASE_SECRET_KEY is empty, so the admin panel cannot work.", "Copy the secret key from Project Settings > API Keys.");
    return;
  }
  const secret = createClient(url, secretKey, options);
  const admin = await secret.rpc("admin_settings");
  if (admin.error) {
    bad(`The secret key does not work: ${admin.error.message}`, "Copy it again from Project Settings > API Keys.");
    return;
  }
  ok("The secret key works, so the admin panel can use the database.");

  const bucket = await secret.storage.getBucket("media");
  if (bucket.error || !bucket.data?.public) {
    bad("The photo storage is missing or not public.", 'Create a public bucket named "media" under Storage.');
  } else ok("Photo uploads have their storage.");

  if (settings.data.whatsapp) ok(`WhatsApp orders go to ${settings.data.whatsapp}.`);
  else note("Add your WhatsApp number in the admin panel under Settings to switch on WhatsApp orders.");
}

await check();
finish();
