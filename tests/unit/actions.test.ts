/**
 * Calls the Super Admin Server Actions directly (as an attacker could, with a
 * crafted request) to prove each action checks the caller's role itself,
 * independent of the proxy and of the page that renders the form.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Minimal stand-ins for the Next.js request APIs ------------------------
let sessionToken: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "pos_session" && sessionToken ? { name, value: sessionToken } : undefined,
    set: () => {},
    delete: () => {},
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/cache", () => ({ io: async () => {}, revalidatePath: () => {}, refresh: () => {} }));
// ---------------------------------------------------------------------------

import {
  createShopAction,
  deleteShopAction,
  suspendShopAction,
  updateSubscriptionAction,
} from "@/actions/super-admin/shops";
import { signMockSession } from "@/lib/auth/mock-session";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import type { AppRole } from "@/types/models";

const GV = "20000000-0000-4000-8000-000000000001";
const USERS: Record<string, { id: string; role: AppRole }> = {
  superAdmin: { id: "30000000-0000-4000-8000-000000000001", role: "super_admin" },
  shopAdmin: { id: "30000000-0000-4000-8000-000000000011", role: "shop_admin" },
  cashier: { id: "30000000-0000-4000-8000-000000000012", role: "cashier" },
};

async function signInAs(user: keyof typeof USERS | null) {
  sessionToken = user
    ? await signMockSession({
        sub: USERS[user].id,
        role: USERS[user].role,
        exp: Math.floor(Date.now() / 1000) + 600,
      })
    : undefined;
}

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  return data;
}

const gvStatus = () => getMockStore().shops.find((s) => s.id === GV)?.status;

beforeEach(() => {
  resetMockStore();
  sessionToken = undefined;
});

describe("Super Admin actions refuse other callers", () => {
  it("signed-out caller is sent to /login and nothing changes", async () => {
    await signInAs(null);
    await expect(suspendShopAction({}, form({ shopId: GV, reason: "x" }))).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(gvStatus()).toBe("active");
  });

  for (const role of ["shopAdmin", "cashier"] as const) {
    it(`${role} cannot suspend, delete, re-plan or create shops`, async () => {
      await signInAs(role);
      const denied = "REDIRECT:/unauthorized?reason=role";

      await expect(suspendShopAction({}, form({ shopId: GV, reason: "x" }))).rejects.toThrow(
        denied,
      );
      await expect(
        deleteShopAction({}, form({ shopId: GV, confirmSlug: "green-valley-grocery" })),
      ).rejects.toThrow(denied);
      await expect(
        updateSubscriptionAction(
          {},
          form({
            shopId: GV,
            planId: "10000000-0000-4000-8000-000000000001",
            status: "cancelled",
            periodEnd: "2099-01-01",
          }),
        ),
      ).rejects.toThrow(denied);
      await expect(createShopAction({}, form({ name: "Evil" }))).rejects.toThrow(denied);

      const db = getMockStore();
      expect(gvStatus()).toBe("active");
      expect(db.shops).toHaveLength(3);
      expect(db.subscriptions.find((s) => s.shop_id === GV)?.status).toBe("active");
    });
  }
});

describe("Super Admin actions work for the Super Admin", () => {
  it("suspend needs a reason, then suspends and logs it", async () => {
    await signInAs("superAdmin");

    const missing = await suspendShopAction({}, form({ shopId: GV, reason: "" }));
    expect(missing.fieldErrors?.reason).toBeTruthy();
    expect(gvStatus()).toBe("active");

    const done = await suspendShopAction({}, form({ shopId: GV, reason: "Unpaid" }));
    expect(done.ok).toBe(true);
    expect(gvStatus()).toBe("suspended");
    const log = getMockStore().activity_logs.at(-1);
    expect(log).toMatchObject({
      action: "shop.suspended",
      shop_id: GV,
      actor_id: USERS.superAdmin.id,
    });
  });

  it("delete refuses a wrong confirmation", async () => {
    await signInAs("superAdmin");
    const result = await deleteShopAction({}, form({ shopId: GV, confirmSlug: "nope" }));
    expect(result.fieldErrors?.confirmSlug).toContain("green-valley-grocery");
    expect(getMockStore().shops.some((s) => s.id === GV)).toBe(true);
  });

  it("invalid create input returns field errors and never echoes the password", async () => {
    await signInAs("superAdmin");
    const result = await createShopAction(
      {},
      form({ name: "X", slug: "Bad Slug", ownerPassword: "TopSecret1", ownerEmail: "a@b.co" }),
    );
    expect(result.fieldErrors?.slug).toBeTruthy();
    expect(result.values?.ownerEmail).toBe("a@b.co");
    expect(result.values).not.toHaveProperty("ownerPassword");
  });
});
