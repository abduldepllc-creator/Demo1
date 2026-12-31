import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { callLocalFunction, openLocalDatabase } from "../src/lib/db/local-database.ts";

/** Runs the real migrations and seed in an in-memory Postgres. */

type Card = { slug: string; price: number; compareAtPrice: number | null; inStock: boolean };
type List = { items: Card[]; total: number };

let db: PGlite;
const call = <T>(name: string, args: Record<string, unknown> = {}) =>
  callLocalFunction(db, name, args) as Promise<T>;

const customer = {
  name: "Test Customer",
  phone: "+92 300 1234567",
  email: "",
  address: "House 1, Street 2, Gulberg",
  city: "Lahore",
  province: "Punjab",
  notes: "",
};

async function variantOf(slug: string) {
  const { rows } = await db.query<{ id: string; stock: number; price: number }>(
    `select v.id, v.stock, coalesce(v.price, p.price) as price
     from product_variants v join products p on p.id = v.product_id
     where p.slug = $1 order by v.sort_order limit 1`,
    [slug],
  );
  return rows[0];
}

function order(items: { variantId: string; quantity: number }[], total: number, key = randomUUID()) {
  return call<{ orderNumber: string; accessToken: string }>("place_order", {
    p_idempotency_key: key,
    p_customer: customer,
    p_items: items,
    p_expected_total: total,
  });
}

before(async () => {
  db = await openLocalDatabase();
});

test("seed can be run twice", async () => {
  const count = async () =>
    (await db.query<{ n: number }>("select count(*)::int as n from products")).rows[0].n;
  const first = await count();
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  assert.equal(await count(), first);
});

test("a parent category includes the products of its sub-categories", async () => {
  const parent = await call<List>("get_products", { p_category: "home-kitchen", p_limit: 100 });
  const child = await call<List>("get_products", { p_category: "cookware" });
  assert.ok(child.total > 0 && parent.total > child.total);
  const categories = await call<{ slug: string; productCount: number }[]>("get_categories");
  assert.equal(categories.find((c) => c.slug === "home-kitchen")?.productCount, parent.total);
});

test("filters, sorting and paging", async () => {
  const cheap = await call<List>("get_products", { p_min: 1000, p_max: 2000, p_sort: "price-asc" });
  const prices = cheap.items.map((p) => p.price);
  assert.ok(prices.every((p) => p >= 1000 && p <= 2000));
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

  const sale = await call<List>("get_products", { p_on_sale: true, p_limit: 100 });
  assert.ok(sale.total > 0 && sale.items.every((p) => p.compareAtPrice! > p.price));

  const stocked = await call<List>("get_products", { p_in_stock: true, p_limit: 100 });
  assert.ok(stocked.items.every((p) => p.inStock));

  const one = await call<List>("get_products", { p_limit: 10 });
  const two = await call<List>("get_products", { p_limit: 10, p_offset: 10 });
  const slugs = [...one.items, ...two.items].map((p) => p.slug);
  assert.equal(new Set(slugs).size, 20);
});

test("search matches plurals, part words and local words, and survives symbols", async () => {
  const slugs = async (q: string) =>
    (await call<List>("get_products", { p_search: q, p_sort: "relevance" })).items.map((p) => p.slug);
  assert.ok((await slugs("watches")).length >= 3);
  assert.ok((await slugs("blen")).includes("countertop-blender"));
  assert.ok((await slugs("karahi")).includes("carbon-steel-wok"));
  assert.deepEqual(await slugs("'; drop table products; --"), []);
  assert.deepEqual(await slugs("&|!()"), []);
  assert.deepEqual(await slugs("the"), []);
});

test("an order takes stock, calculates totals and can be tracked", async () => {
  const variant = await variantOf("matte-black-mug");
  const total = variant.price * 2 + 250;
  const placed = await order([{ variantId: variant.id, quantity: 2 }], total);
  assert.match(placed.orderNumber, /^KK-\d+$/);
  assert.equal((await variantOf("matte-black-mug")).stock, variant.stock - 2);

  const byToken = await call<{ total: number; items: unknown[] }>("get_order", {
    p_token: placed.accessToken,
  });
  assert.equal(byToken.total, total);
  assert.equal(byToken.items.length, 1);

  const track = (phone: string) =>
    call("track_order", { p_order_number: placed.orderNumber.toLowerCase(), p_phone: phone });
  assert.ok(await track("0300-1234567"));
  assert.equal(await track("03009999999"), null);
});

test("delivery is free from the threshold", async () => {
  const variant = await variantOf("countertop-blender");
  const placed = await order([{ variantId: variant.id, quantity: 1 }], variant.price);
  const saved = await call<{ shippingFee: number }>("get_order", { p_token: placed.accessToken });
  assert.equal(saved.shippingFee, 0);
});

test("submitting twice creates one order", async () => {
  const variant = await variantOf("bamboo-spatula");
  const key = randomUUID();
  const items = [{ variantId: variant.id, quantity: 1 }];
  const first = await order(items, variant.price + 250, key);
  const second = await order(items, variant.price + 250, key);
  assert.equal(first.orderNumber, second.orderNumber);
  assert.equal((await variantOf("bamboo-spatula")).stock, variant.stock - 1);
});

test("bad orders are refused and change nothing", async () => {
  const variant = await variantOf("red-nail-polish");
  const line = (quantity: number) => [{ variantId: variant.id, quantity }];
  await assert.rejects(order([], 0), /CART_EMPTY/);
  await assert.rejects(order(line(0), 250), /ITEM_UNAVAILABLE/);
  await assert.rejects(order(line(-1), 0), /ITEM_UNAVAILABLE/);
  await assert.rejects(order([{ variantId: randomUUID(), quantity: 1 }], 0), /ITEM_UNAVAILABLE/);
  await assert.rejects(order(line(1), 1), /PRICE_CHANGED/);
  await assert.rejects(order(line(variant.stock + 1), 0), /OUT_OF_STOCK/);
  // The same variant split over two lines is added up.
  await assert.rejects(order([...line(variant.stock), ...line(1)], 0), /OUT_OF_STOCK/);
  assert.equal((await variantOf("red-nail-polish")).stock, variant.stock);
});

test("visitors cannot read orders or change the catalogue directly", async () => {
  const asVisitor = (sql: string) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return tx.query(sql);
    });
  await assert.rejects(asVisitor("select * from orders"), /permission denied/);
  await assert.rejects(asVisitor("select * from order_items"), /permission denied/);
  await assert.rejects(asVisitor("select * from contact_messages"), /permission denied/);
  await assert.rejects(asVisitor("update products set price = 1"), /permission denied/);
  await assert.rejects(asVisitor("select order_json(o) from orders o"), /permission denied/);
});

test("hidden products disappear everywhere", async () => {
  const variant = await variantOf("volleyball");
  await db.query("update products set is_active = false where slug = 'volleyball'");
  assert.equal(await call("get_product", { p_slug: "volleyball" }), null);
  assert.deepEqual(await call("get_cart_variants", { p_ids: [variant.id] }), []);
  await assert.rejects(order([{ variantId: variant.id, quantity: 1 }], 0), /ITEM_UNAVAILABLE/);
  await db.query("update products set is_active = true where slug = 'volleyball'");
});

// Last, because it empties the catalogue.
test("demo data can be removed without touching orders or own products", async () => {
  await db.exec(`insert into products (category_id, name, slug, price)
    select id, 'My product', 'my-product', 500 from categories where slug = 'bags'`);
  await db.exec(readFileSync("supabase/remove_demo_data.sql", "utf8"));
  const { rows } = await db.query<{ products: number; categories: string[]; orders: number }>(`
    select (select count(*)::int from products) as products,
           (select array_agg(slug order by slug) from categories) as categories,
           (select count(*)::int from orders) as orders`);
  assert.equal(rows[0].products, 1);
  assert.deepEqual(rows[0].categories, ["bags", "bags-accessories"]);
  assert.ok(rows[0].orders >= 3);
});
