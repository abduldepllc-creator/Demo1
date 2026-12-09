/**
 * MOCK MODE ONLY: a mutable, in-memory copy of the dummy data.
 *
 * Changes made in the app (create shop, suspend, edit subscription, …) are
 * applied here, so mock mode behaves like a real database while the dev
 * server runs. Everything resets to the seed data when the server restarts.
 *
 * Kept on globalThis so hot-reloading a file in development does not wipe it.
 */
import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { MOCK_GENERATED_AT, mockDb, type MockDatabase } from "./index";

export type MockStore = MockDatabase & {
  /** Passwords of accounts created in the app (seeded accounts use DEMO_PASSWORD). */
  passwordHashes: Record<string, string>;
};

const globalForMock = globalThis as typeof globalThis & { __posMockStore?: MockStore };

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

/**
 * Moves every timestamp forward by the time elapsed since data.json was
 * generated, so the demo always looks current: "yesterday's" sales stay
 * yesterday, a trial "ending in 11 days" still ends in 11 days, and the
 * 30-day figures never drop to zero as the calendar moves on.
 */
function shiftTimestamps(db: MockDatabase, offsetMs: number): void {
  if (offsetMs <= 0) return;
  for (const rows of Object.values(db) as Record<string, unknown>[][]) {
    for (const row of rows) {
      for (const [key, value] of Object.entries(row)) {
        if (typeof value === "string" && ISO_TIMESTAMP.test(value)) {
          row[key] = new Date(Date.parse(value) + offsetMs).toISOString();
        }
      }
    }
  }
}

export function getMockStore(): MockStore {
  if (!globalForMock.__posMockStore) {
    const db = structuredClone(mockDb);
    shiftTimestamps(db, Date.now() - Date.parse(MOCK_GENERATED_AT));
    globalForMock.__posMockStore = { ...db, passwordHashes: {} };
  }
  return globalForMock.__posMockStore;
}

/** Test helper: discard all changes and start again from the seed data. */
export function resetMockStore(): void {
  globalForMock.__posMockStore = undefined;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `${salt.toString("base64url")}.${hash.toString("base64url")}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const [saltText, hashText] = stored.split(".");
  if (!saltText || !hashText) return false;
  const expected = Buffer.from(hashText, "base64url");
  const actual = scryptSync(password, Buffer.from(saltText, "base64url"), expected.length);
  return timingSafeEqual(actual, expected);
}
