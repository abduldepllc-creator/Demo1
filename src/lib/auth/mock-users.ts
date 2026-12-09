/**
 * MOCK MODE ONLY: user lookup and password check against the in-memory mock
 * store (seeded from the same users as supabase/seed/seed.sql).
 */
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { DEMO_PASSWORD } from "@/lib/mock";
import { getMockStore, verifyPasswordHash } from "@/lib/mock/store";
import type { SessionUser } from "./types";

function toSessionUser(profileId: string): SessionUser | null {
  const store = getMockStore();
  const profile = store.profiles.find((p) => p.id === profileId);
  if (!profile) return null;

  const shop = profile.shop_id ? store.shops.find((s) => s.id === profile.shop_id) : undefined;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    isActive: profile.is_active,
    shop: shop ? { id: shop.id, name: shop.name, status: shop.status } : null,
  };
}

export function findMockUserById(id: string): SessionUser | null {
  return toSessionUser(id);
}

/** Constant-time string comparison (hash first so lengths always match). */
function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Returns the user if the email exists and the password matches.
 * Seeded demo accounts use DEMO_PASSWORD; accounts created in the app use the
 * password chosen when they were created.
 */
export function verifyMockCredentials(email: string, password: string): SessionUser | null {
  const store = getMockStore();
  const normalized = email.trim().toLowerCase();
  const profile = store.profiles.find((p) => p.email.toLowerCase() === normalized);

  const storedHash = profile ? store.passwordHashes[profile.id] : undefined;
  // Always run a comparison so a wrong email takes about as long as a wrong password.
  const passwordOk = storedHash
    ? verifyPasswordHash(password, storedHash)
    : safeEqual(password, DEMO_PASSWORD);

  if (!profile || !passwordOk) return null;
  return toSessionUser(profile.id);
}
