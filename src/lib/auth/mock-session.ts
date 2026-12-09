/**
 * MOCK MODE ONLY: a signed session cookie used while no Supabase project is
 * connected. Supabase manages its own session cookies in "supabase" mode.
 *
 * Format:  base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature)
 *
 * The signature means the browser cannot edit the cookie (e.g. to change its
 * role) without the server noticing. The payload is NOT encrypted; it only
 * holds a user id, a role and an expiry time.
 *
 * Used by both src/proxy.ts and server code, so it relies only on Web Crypto
 * and Buffer (both available in the Node.js runtime that Proxy uses).
 */
import "server-only";
import { isAppRole } from "@/constants/roles";
import type { AppRole } from "@/types/models";

export const MOCK_SESSION_COOKIE = "pos_session";
export const MOCK_SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // one 8-hour working shift

export type MockSessionPayload = {
  /** profile / user id */
  sub: string;
  /** Used only for fast redirects in proxy.ts. Pages re-check the real role. */
  role: AppRole;
  /** expiry, seconds since epoch */
  exp: number;
};

const DEV_FALLBACK_SECRET = "dev-only-insecure-mock-session-secret-do-not-use-in-production";

function getSecret(): string {
  const secret = process.env.MOCK_SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MOCK_SESSION_SECRET must be set (at least 32 characters) to use mock login in production.",
    );
  }
  return DEV_FALLBACK_SECRET;
}

let keyPromise: Promise<CryptoKey> | undefined;
function getKey(): Promise<CryptoKey> {
  keyPromise ??= crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  return keyPromise;
}

export async function signMockSession(payload: MockSessionPayload): Promise<string> {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = await crypto.subtle.sign(
    "HMAC",
    await getKey(),
    new TextEncoder().encode(body),
  );
  return `${body}.${Buffer.from(signature).toString("base64url")}`;
}

/** Returns the payload if the cookie is genuine and not expired, otherwise null. */
export async function verifyMockSession(
  token: string | undefined | null,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<MockSessionPayload | null> {
  if (!token) return null;

  const [body, signature, ...rest] = token.split(".");
  if (!body || !signature || rest.length > 0) return null;

  try {
    // crypto.subtle.verify compares in constant time.
    const valid = await crypto.subtle.verify(
      "HMAC",
      await getKey(),
      Buffer.from(signature, "base64url"),
      new TextEncoder().encode(body),
    );
    if (!valid) return null;

    const payload: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof (payload as MockSessionPayload).sub !== "string" ||
      !isAppRole((payload as MockSessionPayload).role) ||
      typeof (payload as MockSessionPayload).exp !== "number"
    ) {
      return null;
    }

    const session = payload as MockSessionPayload;
    return session.exp > nowSeconds ? session : null;
  } catch {
    return null;
  }
}

export function mockSessionCookieOptions(maxAgeSeconds = MOCK_SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
