/**
 * Super Admin resets a shop owner's password. Calls the Server Action directly,
 * as a crafted request could, to prove that only a Super Admin can use it,
 * only a Shop Admin of the given shop can be targeted, and the new password is
 * never echoed back or logged.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { resetOwnerPasswordAction } from "@/actions/super-admin/shops";
import { signMockSession } from "@/lib/auth/mock-session";
import { verifyMockCredentials } from "@/lib/auth/mock-users";
import { DEMO_PASSWORD } from "@/lib/mock";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import type { AppRole } from "@/types/models";

const GV = "20000000-0000-4000-8000-000000000001";
const CMH = "20000000-0000-4000-8000-000000000002";
const USERS = {
  superAdmin: { id: "30000000-0000-4000-8000-000000000001", role: "super_admin" },
  gvOwner: { id: "30000000-0000-4000-8000-000000000011", role: "shop_admin" },
  gvCashier: { id: "30000000-0000-4000-8000-000000000012", role: "cashier" },
  cmhOwner: { id: "30000000-0000-4000-8000-000000000021", role: "shop_admin" },
} satisfies Record<string, { id: string; role: AppRole }>;
const GV_OWNER_EMAIL = "owner.greenvalley@example.com";
const NEW_PASSWORD = "NewSecret42";

async function signInAs(user: keyof typeof USERS | null) {
  sessionToken = user
    ? await signMockSession({
        sub: USERS[user].id,
        role: USERS[user].role,
        exp: Math.floor(Date.now() / 1000) + 600,
      })
    : undefined;
}
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  return data;
};
const reset = (fields: Partial<Record<"shopId" | "ownerId" | "password", string>>) =>
  resetOwnerPasswordAction(
    {},
    form({ shopId: GV, ownerId: USERS.gvOwner.id, password: NEW_PASSWORD, ...fields }),
  );

beforeEach(() => {
  resetMockStore();
  sessionToken = undefined;
});

describe("Super Admin resets a shop owner's password", () => {
  it("the new password works at once and the old one stops working", async () => {
    await signInAs("superAdmin");
    const result = await reset({});
    expect(result).toMatchObject({ ok: true });
    expect(result.message).toContain("Gina Valley");

    expect(verifyMockCredentials(GV_OWNER_EMAIL, NEW_PASSWORD)?.id).toBe(USERS.gvOwner.id);
    expect(verifyMockCredentials(GV_OWNER_EMAIL, DEMO_PASSWORD)).toBeNull();
  });

  it("is logged without the password, and never echoes it back", async () => {
    await signInAs("superAdmin");
    const result = await reset({});
    expect(JSON.stringify(result)).not.toContain(NEW_PASSWORD);

    const entry = getMockStore().activity_logs.find((a) => a.action === "owner.password_reset");
    expect(entry).toMatchObject({
      shop_id: GV,
      actor_id: USERS.superAdmin.id,
      entity_type: "profile",
      entity_id: USERS.gvOwner.id,
    });
    expect(JSON.stringify(entry)).not.toContain(NEW_PASSWORD);
  });
});

describe("only a Shop Admin of the given shop can be targeted", () => {
  it.each([
    ["a cashier of the shop", GV, USERS.gvCashier.id],
    ["another shop's owner (wrong shop id)", GV, USERS.cmhOwner.id],
    ["the Super Admin's own account", GV, USERS.superAdmin.id],
    ["an unknown account", GV, "30000000-0000-4000-8000-000000000999"],
    ["the owner, but under another shop", CMH, USERS.gvOwner.id],
  ])("refuses %s and changes nothing", async (_name, shopId, ownerId) => {
    await signInAs("superAdmin");
    const hashes = { ...getMockStore().passwordHashes };
    expect(await reset({ shopId, ownerId })).toEqual({ error: "Shop owner not found" });
    expect(getMockStore().passwordHashes).toEqual(hashes);
    expect(getMockStore().activity_logs.some((a) => a.action === "owner.password_reset")).toBe(
      false,
    );
  });
});

describe("role checks", () => {
  it.each([["gvOwner"], ["gvCashier"], ["cmhOwner"]] as const)(
    "%s cannot reset an owner's password",
    async (user) => {
      await signInAs(user);
      await expect(reset({})).rejects.toThrow("REDIRECT:/unauthorized?reason=role");
      expect(verifyMockCredentials(GV_OWNER_EMAIL, DEMO_PASSWORD)).not.toBeNull();
    },
  );

  it("a signed-out request is sent to sign in", async () => {
    await signInAs(null);
    await expect(reset({})).rejects.toThrow(/REDIRECT:\/login/);
    expect(verifyMockCredentials(GV_OWNER_EMAIL, DEMO_PASSWORD)).not.toBeNull();
  });
});

describe("validation", () => {
  it.each([
    ["too short", "Ab1", "At least 8 characters"],
    ["no number", "abcdefgh", "Include at least one number"],
    ["no letter", "12345678", "Include at least one letter"],
  ])("rejects a weak password (%s) without changing anything", async (_name, password, message) => {
    await signInAs("superAdmin");
    const result = await reset({ password });
    expect(result).toEqual({ fieldErrors: { password: message } });
    expect(verifyMockCredentials(GV_OWNER_EMAIL, DEMO_PASSWORD)).not.toBeNull();
  });

  it("a tampered hidden id is an invalid request, not a field error", async () => {
    await signInAs("superAdmin");
    expect(await reset({ ownerId: "not-a-uuid" })).toEqual({ error: "Invalid request" });
    expect(await reset({ shopId: "", password: "x" })).toEqual({ error: "Invalid request" });
  });
});
