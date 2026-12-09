import { describe, expect, it } from "vitest";
import { signMockSession, verifyMockSession } from "@/lib/auth/mock-session";
import { findMockUserById, verifyMockCredentials } from "@/lib/auth/mock-users";
import { getAccessProblem } from "@/lib/auth/types";
import { DEMO_PASSWORD } from "@/lib/mock";

const now = Math.floor(Date.now() / 1000);
const CASHIER_ID = "30000000-0000-4000-8000-000000000012";

describe("mock session cookie", () => {
  it("round-trips a valid session", async () => {
    const token = await signMockSession({ sub: CASHIER_ID, role: "cashier", exp: now + 60 });
    await expect(verifyMockSession(token)).resolves.toEqual({
      sub: CASHIER_ID,
      role: "cashier",
      exp: now + 60,
    });
  });

  it("rejects an expired session", async () => {
    const token = await signMockSession({ sub: CASHIER_ID, role: "cashier", exp: now - 1 });
    await expect(verifyMockSession(token)).resolves.toBeNull();
  });

  it("rejects a session whose role was edited (privilege escalation)", async () => {
    const token = await signMockSession({ sub: CASHIER_ID, role: "cashier", exp: now + 60 });
    const [, signature] = token.split(".");
    const forgedBody = Buffer.from(
      JSON.stringify({ sub: CASHIER_ID, role: "super_admin", exp: now + 60 }),
    ).toString("base64url");
    await expect(verifyMockSession(`${forgedBody}.${signature}`)).resolves.toBeNull();
  });

  it("rejects garbage, empty and unsigned values", async () => {
    for (const token of [undefined, null, "", "abc", "a.b.c", "e30.", ".sig"]) {
      await expect(verifyMockSession(token)).resolves.toBeNull();
    }
  });

  it("rejects a validly signed payload with an unknown role", async () => {
    // @ts-expect-error: deliberately invalid role
    const token = await signMockSession({ sub: CASHIER_ID, role: "owner", exp: now + 60 });
    await expect(verifyMockSession(token)).resolves.toBeNull();
  });
});

describe("mock credentials", () => {
  it("accepts every demo account with the demo password (case-insensitive email)", () => {
    const user = verifyMockCredentials("  Owner.GreenValley@Example.com ", DEMO_PASSWORD);
    expect(user?.role).toBe("shop_admin");
    expect(user?.shop?.name).toBe("Green Valley Grocery");
  });

  it("rejects a wrong password and an unknown email", () => {
    expect(verifyMockCredentials("owner.greenvalley@example.com", "wrong")).toBeNull();
    expect(verifyMockCredentials("nobody@example.com", DEMO_PASSWORD)).toBeNull();
  });

  it("super admin has no shop and no access problem", () => {
    const user = verifyMockCredentials("superadmin@example.com", DEMO_PASSWORD);
    expect(user?.shop).toBeNull();
    expect(user && getAccessProblem(user)).toBeNull();
  });

  it("users of the suspended shop are blocked", () => {
    const user = verifyMockCredentials("owner.sunsetbakery@example.com", DEMO_PASSWORD);
    expect(user && getAccessProblem(user)).toBe("shop_suspended");
  });

  it("an inactive user is blocked", () => {
    const user = findMockUserById(CASHIER_ID);
    expect(user).not.toBeNull();
    expect(getAccessProblem({ ...user!, isActive: false })).toBe("inactive");
  });
});
