import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_PATH } from "@/config/admin";
import { usesSupabase } from "@/lib/db";

const COOKIE = "kk-admin";
const SESSION_HOURS = 72;

const username = process.env.ADMIN_USERNAME ?? "";
const password = process.env.ADMIN_PASSWORD ?? "";
const secret = process.env.ADMIN_SESSION_SECRET ?? "";
const online = Boolean(process.env.VERCEL);

export const hasWeakPassword = password.length < 10;

/** A reason why nobody can log in yet, or null when everything is set up. */
export function setupProblem(): string | null {
  if (!username || !password) return "Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.local, then restart.";
  if (usesSupabase && !process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return "Set SUPABASE_SECRET_KEY in .env.local, then restart. The admin panel needs it to save changes.";
  }
  if (online && (hasWeakPassword || secret.length < 20)) {
    return "This website is online. Set an ADMIN_PASSWORD of at least 10 characters and a long random ADMIN_SESSION_SECRET in your hosting settings.";
  }
  return null;
}

const hash = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(hash(a), hash(b));

// Includes the login, so changing the password ends every session.
const sign = (expires: string) =>
  createHmac("sha256", JSON.stringify([secret, username, password]))
    .update(expires)
    .digest("hex");

export function checkLogin(name: string, pass: string) {
  const nameOk = same(name, username);
  const passOk = same(pass, password);
  return setupProblem() === null && nameOk && passOk;
}

export async function startSession() {
  const expires = String(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: online || https,
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  // The login depends on the current time, so it is never part of a prebuilt page.
  await io();
  const [expires, signature] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  return Boolean(
    expires &&
    signature &&
    setupProblem() === null &&
    same(signature, sign(expires)) &&
    Number(expires) > Date.now(),
  );
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect(`${ADMIN_PATH}/login`);
}
