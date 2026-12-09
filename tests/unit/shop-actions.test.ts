/**
 * Calls the Shop Admin Server Actions directly, as an attacker could with a
 * crafted request, to prove that each action checks the role itself, only
 * ever touches the caller's own shop, and ignores any shop id in the form.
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

import { createProductAction, updateProductAction } from "@/actions/shop-admin/catalog";
import {
  createCashierAction,
  updateCashierAction,
  voidSaleAction,
} from "@/actions/shop-admin/operations";
import { signMockSession } from "@/lib/auth/mock-session";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import type { AppRole } from "@/types/models";

const GV = "20000000-0000-4000-8000-000000000001";
const CMH = "20000000-0000-4000-8000-000000000002";
const CMH_CHARGER = "50000000-0000-4000-8000-000000000203";
const CMH_CASHIER = "30000000-0000-4000-8000-000000000022";
const USERS: Record<string, { id: string; role: AppRole }> = {
  superAdmin: { id: "30000000-0000-4000-8000-000000000001", role: "super_admin" },
  gvOwner: { id: "30000000-0000-4000-8000-000000000011", role: "shop_admin" },
  gvCashier: { id: "30000000-0000-4000-8000-000000000012", role: "cashier" },
  sbOwner: { id: "30000000-0000-4000-8000-000000000031", role: "shop_admin" },
};

async function signInAs(user: keyof typeof USERS) {
  sessionToken = await signMockSession({
    sub: USERS[user].id,
    role: USERS[user].role,
    exp: Math.floor(Date.now() / 1000) + 600,
  });
}
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  return data;
};
const productFields = {
  name: "Smuggled",
  unit: "pcs",
  sellPrice: "1",
  costPrice: "0.5",
  lowStockThreshold: "0",
  trackStock: "on",
  isActive: "on",
};

beforeEach(() => {
  resetMockStore();
  sessionToken = undefined;
});

describe("role checks", () => {
  for (const role of ["gvCashier", "superAdmin"] as const) {
    it(`${role} cannot use Shop Admin actions`, async () => {
      await signInAs(role);
      const denied = "REDIRECT:/unauthorized?reason=role";
      await expect(createProductAction({}, form(productFields))).rejects.toThrow(denied);
      await expect(
        createCashierAction(
          {},
          form({
            fullName: "X",
            email: "x@example.com",
            password: "Abcdefg1",
            maxDiscountPercent: "100",
          }),
        ),
      ).rejects.toThrow(denied);
      const sale = getMockStore().sales.find((s) => s.shop_id === GV && s.status === "completed")!;
      await expect(voidSaleAction({}, form({ saleId: sale.id, reason: "nope" }))).rejects.toThrow(
        denied,
      );
      expect(sale.status).toBe("completed");
      expect(getMockStore().products.some((p) => p.name === "Smuggled")).toBe(false);
    });
  }

  it("the owner of a suspended shop is refused", async () => {
    await signInAs("sbOwner");
    await expect(createProductAction({}, form(productFields))).rejects.toThrow(
      "REDIRECT:/unauthorized?reason=shop_suspended",
    );
  });
});

describe("tenant isolation through actions", () => {
  it("a shop id in the form is ignored: the product goes to the caller's shop", async () => {
    await signInAs("gvOwner");
    await expect(
      createProductAction({}, form({ ...productFields, shop_id: CMH, shopId: CMH })),
    ).rejects.toThrow(/^REDIRECT:\/shop\/products\//);
    const created = getMockStore().products.find((p) => p.name === "Smuggled")!;
    expect(created.shop_id).toBe(GV);
  });

  it("cannot edit another shop's product, cashier or sale by id", async () => {
    await signInAs("gvOwner");
    const before = structuredClone(getMockStore().products.find((p) => p.id === CMH_CHARGER));

    const edit = await updateProductAction(
      {},
      form({ ...productFields, productId: CMH_CHARGER, sellPrice: "0.01" }),
    );
    expect(edit.error).toBe("Product not found");
    expect(getMockStore().products.find((p) => p.id === CMH_CHARGER)).toEqual(before);

    const cashier = await updateCashierAction(
      {},
      form({ cashierId: CMH_CASHIER, fullName: "Hijacked", maxDiscountPercent: "100" }),
    );
    expect(cashier.error).toBe("Cashier not found");
    expect(getMockStore().profiles.find((p) => p.id === CMH_CASHIER)).toMatchObject({
      is_active: true,
      max_discount_percent: 10,
    });

    const cmhSale = getMockStore().sales.find((s) => s.shop_id === CMH)!;
    const voided = await voidSaleAction({}, form({ saleId: cmhSale.id, reason: "hijack" }));
    expect(voided.error).toBe("Sale not found");
    expect(cmhSale.status).toBe("completed");
  });
});

describe("validation", () => {
  it("returns field errors and never echoes a password", async () => {
    await signInAs("gvOwner");
    const result = await createCashierAction(
      {},
      form({ fullName: "A", email: "bad", password: "SecretPass1", maxDiscountPercent: "150" }),
    );
    expect(result.fieldErrors).toMatchObject({
      fullName: expect.any(String),
      email: expect.any(String),
      maxDiscountPercent: expect.any(String),
    });
    expect(result.values).not.toHaveProperty("password");
  });
});

describe("checkboxes", () => {
  // Browsers send nothing for an unticked checkbox. This must mean "false",
  // not a validation error (regression test).
  it("unticking Active deactivates a cashier", async () => {
    await signInAs("gvOwner");
    const result = await updateCashierAction(
      {},
      form({ cashierId: USERS.gvCashier.id, fullName: "Sam Taylor", maxDiscountPercent: "10" }),
    );
    expect(result.ok).toBe(true);
    expect(getMockStore().profiles.find((p) => p.id === USERS.gvCashier.id)?.is_active).toBe(false);
  });

  it("a product can be saved with every checkbox unticked", async () => {
    await signInAs("gvOwner");
    const { trackStock: _t, isActive: _a, ...unticked } = productFields;
    void _t;
    void _a;
    await expect(createProductAction({}, form(unticked))).rejects.toThrow(
      /^REDIRECT:\/shop\/products\//,
    );
    expect(getMockStore().products.find((p) => p.name === "Smuggled")).toMatchObject({
      track_stock: false,
      is_active: false,
    });
  });
});
