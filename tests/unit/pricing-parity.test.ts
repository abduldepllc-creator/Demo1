/**
 * The checkout screen shows totals computed by src/lib/pos/pricing.ts; the
 * database charges what create_sale() computes. This test runs hundreds of
 * random carts through BOTH (the real SQL function, in PGlite) and requires
 * identical results to the cent, so the cashier never sees a different total
 * than the one charged.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { priceLine, roundMoney, roundQuantity, sumLines } from "@/lib/pos/pricing";
// @ts-expect-error: plain JavaScript test helper without type declarations
import { asUser, createLocalDb } from "../../scripts/db/local-db.mjs";

type Product = { id: string; sell_price: string; tax_rate: string | null; unit: string };

const GV = "20000000-0000-4000-8000-000000000001";
const GV_OWNER = "30000000-0000-4000-8000-000000000011"; // Shop Admin: no discount limit

// Deterministic pseudo-random numbers, so a failure is reproducible.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any;
let products: Product[];
let shopTax: number;

beforeAll(async () => {
  db = await createLocalDb();
  // Stock is not what this test is about: allow selling below zero.
  await db.query("update public.shops set allow_negative_stock = true where id = $1", [GV]);
  products = (
    await db.query(
      "select id, sell_price, tax_rate, unit from public.products where shop_id = $1 and is_active",
      [GV],
    )
  ).rows;
  shopTax = Number(
    (await db.query("select tax_rate from public.shops where id = $1", [GV])).rows[0].tax_rate,
  );
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe("pricing.ts matches create_sale() exactly", () => {
  it("300 random carts: every line and every total is identical", async () => {
    const random = rng(42);
    const mismatches: string[] = [];

    for (let cart = 0; cart < 300; cart++) {
      const lines = Array.from({ length: 1 + Math.floor(random() * 5) }, () => {
        const p = products[Math.floor(random() * products.length)];
        const decimal = !["pcs", "pack", "box", "job"].includes(p.unit);
        const quantity = decimal
          ? roundQuantity(0.001 + random() * 5)
          : 1 + Math.floor(random() * 6);
        const gross = roundMoney(Number(p.sell_price) * quantity);
        const discount = random() < 0.4 ? roundMoney(random() * gross * 0.5) : 0;
        return { p, quantity, discount };
      });

      // App maths
      const priced = [...lines]
        .sort((a, b) => (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0))
        .map((l) =>
          priceLine(
            Number(l.p.sell_price),
            l.quantity,
            l.discount,
            Number(l.p.tax_rate ?? shopTax),
          ),
        );
      const expected = sumLines(priced);

      // Database maths (rolled back after each cart)
      const actual = await asUser(db, GV_OWNER, async (tx: typeof db) => {
        const sale = (
          await tx.query("select * from public.create_sale($1::jsonb, 'cash', 1000000)", [
            JSON.stringify(
              lines.map((l) => ({
                product_id: l.p.id,
                quantity: l.quantity,
                discount_amount: l.discount,
              })),
            ),
          ])
        ).rows[0];
        const items = (
          await tx.query(
            "select line_total, tax_amount from public.sale_items where sale_id = $1 order by product_id, created_at, id",
            [sale.id],
          )
        ).rows;
        return { sale, items };
      });

      const dbTotals = {
        subtotal: Number(actual.sale.subtotal),
        discountTotal: Number(actual.sale.discount_total),
        taxTotal: Number(actual.sale.tax_total),
        total: Number(actual.sale.total),
      };
      if (JSON.stringify(dbTotals) !== JSON.stringify(expected)) {
        mismatches.push(
          `cart ${cart}: app ${JSON.stringify(expected)} vs db ${JSON.stringify(dbTotals)}`,
        );
      }
      const dbLineTotals = actual.items
        .map((i: { line_total: string }) => Number(i.line_total))
        .sort();
      const appLineTotals = priced.map((l) => l.lineTotal).sort();
      if (JSON.stringify(dbLineTotals) !== JSON.stringify(appLineTotals)) {
        mismatches.push(`cart ${cart}: lines app ${appLineTotals} vs db ${dbLineTotals}`);
      }
    }

    expect(mismatches).toEqual([]);
  }, 120_000);
});
