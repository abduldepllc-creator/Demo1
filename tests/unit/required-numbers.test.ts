/**
 * Empty number fields must be refused, not saved as 0. Found with a virtual
 * barcode scanner: its Enter submitted the product form and created a product
 * priced Rs 0 because `Number("") === 0`.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { requiredNumber } from "@/lib/validations/number";
import { createShopSchema } from "@/lib/validations/platform";
import { closeShiftSchema, openShiftSchema } from "@/lib/validations/pos";
import {
  createCashierSchema,
  movementSchema,
  productSchema,
  shopSettingsSchema,
} from "@/lib/validations/shop";

const product = {
  name: "Scanner Test Item",
  barcode: "8964000123456",
  unit: "pcs",
  sellPrice: "280",
  costPrice: "220",
  lowStockThreshold: "0",
};
const errors = (r: {
  success: boolean;
  error?: z.ZodError;
}): Record<string, string[] | undefined> => (r.success ? {} : z.flattenError(r.error!).fieldErrors);

describe("requiredNumber", () => {
  const n = requiredNumber("Enter an amount");
  it.each(["", "   ", undefined, null, "abc"])("refuses %j", (v) => {
    const r = n.safeParse(v);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Enter an amount");
  });
  it.each([
    ["0", 0],
    ["280", 280],
    [" 12.5 ", 12.5],
    [7, 7],
  ])("accepts %j", (v, expected) => {
    expect(n.parse(v)).toBe(expected);
  });
});

describe("forms refuse empty amounts instead of saving 0", () => {
  it("product: empty selling or cost price", () => {
    expect(errors(productSchema.safeParse({ ...product, sellPrice: "" })).sellPrice).toEqual([
      "Enter an amount",
    ]);
    expect(errors(productSchema.safeParse({ ...product, costPrice: "" })).costPrice).toEqual([
      "Enter an amount",
    ]);
    // A real price of 0 (a free item) is still allowed.
    expect(productSchema.parse({ ...product, sellPrice: "0" }).sellPrice).toBe(0);
    expect(productSchema.parse(product)).toMatchObject({ sellPrice: 280, costPrice: 220 });
  });

  it("stock count: empty is refused, 0 is allowed", () => {
    const base = { type: "adjustment", productId: "10000000-0000-4000-8000-000000000001" };
    expect(errors(movementSchema.safeParse({ ...base, quantity: "" }))).toHaveProperty("quantity");
    expect(movementSchema.parse({ ...base, quantity: "0" }).quantity).toBe(0);
  });

  it("shift: empty opening or counted cash", () => {
    expect(errors(openShiftSchema.safeParse({ openingCash: "" })).openingCash).toEqual([
      "Enter the cash in the drawer",
    ]);
    expect(errors(closeShiftSchema.safeParse({ countedCash: "" })).countedCash).toEqual([
      "Enter the cash you counted",
    ]);
    expect(closeShiftSchema.parse({ countedCash: "0" }).countedCash).toBe(0);
  });

  it("tax rate and discount limit", () => {
    expect(errors(shopSettingsSchema.safeParse({ name: "Shop", taxRate: "" })).taxRate).toEqual([
      "Enter a tax rate",
    ]);
    expect(
      errors(
        createCashierSchema.safeParse({
          fullName: "Ali Raza",
          email: "ali@example.com",
          password: "Password123",
          maxDiscountPercent: "",
        }),
      ).maxDiscountPercent,
    ).toEqual(["Enter a percentage"]);
    expect(errors(createShopSchema.safeParse({ taxRate: "" })).taxRate).toEqual([
      "Enter a tax rate",
    ]);
  });
});
