import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { buildSetup } from "../scripts/db-bundle.mjs";
import { callLocalFunction, openLocalDatabase } from "../src/lib/db/local-database.ts";

/** Runs the real migrations and seed in an in-memory Postgres. */

type Card = { slug: string; price: number; compareAtPrice: number | null; inStock: boolean };
type List = { items: Card[]; total: number };

let db: PGlite;
const admin = <T>(name: string, args: Record<string, unknown> = {}) =>
  callLocalFunction(db, name, args, "service_role") as Promise<T>;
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

function order(
  items: { variantId: string; quantity: number }[],
  total: number,
  key = randomUUID(),
  coupon?: string,
) {
  return call<{ orderNumber: string; accessToken: string }>("place_order", {
    p_idempotency_key: key,
    p_customer: customer,
    p_items: items,
    p_expected_total: total,
    p_coupon: coupon,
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
  assert.deepEqual(
    prices,
    [...prices].sort((a, b) => a - b),
  );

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

test("a WhatsApp order is marked, and only with its secret", async () => {
  const mug = await variantOf("matte-black-mug");
  const placed = await order([{ variantId: mug.id, quantity: 1 }], mug.price + 250);
  const read = () => call<{ channel: string }>("get_order", { p_token: placed.accessToken });
  await call("mark_whatsapp_order", { p_token: randomUUID() });
  assert.equal((await read()).channel, "website");
  await call("mark_whatsapp_order", { p_token: placed.accessToken });
  assert.equal((await read()).channel, "whatsapp");
  const list = await admin<{ items: { order_number: string; channel: string }[] }>("admin_orders");
  assert.equal(list.items.find((o) => o.order_number === placed.orderNumber)?.channel, "whatsapp");
});

test("supabase/setup.sql is up to date (npm run db:bundle)", () => {
  assert.equal(readFileSync("supabase/setup.sql", "utf8").replaceAll("\r\n", "\n"), buildSetup());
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

test("visitors cannot call admin functions or read private tables", async () => {
  await assert.rejects(call("admin_orders"), /permission denied/);
  await assert.rejects(
    call("admin_save", { p_table: "coupons", p_id: null, p_data: {} }),
    /permission denied/,
  );
  await assert.rejects(call("admin_login_allowed", { p_ip: "x" }), /permission denied/);
  await assert.rejects(call("order_json"), /permission denied|does not exist/);
  const { rows } = await db.query<{ name: string }>(
    `select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'admin%' and has_function_privilege('anon', p.oid, 'execute')`,
  );
  assert.deepEqual(rows, []);
  for (const table of ["coupons", "subscribers", "admin_login_failures", "order_events", "stock_requests", "product_costs", "variant_costs"]) {
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        return tx.query(`select * from ${table}`);
      }),
      /permission denied/,
    );
  }
});

test("discount codes: checking, limits, ordering and cancelling", async () => {
  const check = (code: string, subtotal: number) =>
    call<{ ok: boolean; discount?: number; reason?: string }>("check_coupon", {
      p_code: code,
      p_subtotal: subtotal,
    });
  assert.deepEqual(await check("welcome10", 3000), { ok: true, code: "WELCOME10", discount: 300 });
  assert.equal((await check("WELCOME10", 50000)).discount, 1000);
  assert.equal((await check("WELCOME10", 100)).reason, "MIN_SUBTOTAL");
  assert.equal((await check("NOPE", 3000)).reason, "NOT_FOUND");

  await admin("admin_save", {
    p_table: "coupons",
    p_id: null,
    p_data: { code: "ONCE", type: "fixed", value: 500, usage_limit: 1 },
  });
  const variant = await variantOf("volleyball");
  const items = [{ variantId: variant.id, quantity: 1 }];
  const total = variant.price - 500 + 250;
  await assert.rejects(order(items, variant.price + 250, randomUUID(), "ONCE"), /PRICE_CHANGED/);
  const placed = await order(items, total, randomUUID(), "once");
  assert.equal((await check("ONCE", 3000)).reason, "USED_UP");
  await assert.rejects(order(items, total, randomUUID(), "ONCE"), /COUPON_INVALID/);

  const { rows } = await db.query<{ id: string }>("select id from orders where order_number = $1", [
    placed.orderNumber,
  ]);
  const status = (p_status: string) => admin("admin_set_order_status", { p_id: rows[0].id, p_status });
  await assert.rejects(admin("admin_delete_order", { p_id: rows[0].id }), /ORDER_NOT_CANCELLED/);
  await status("cancelled");
  await status("cancelled");
  assert.equal((await variantOf("volleyball")).stock, variant.stock);
  assert.equal((await check("ONCE", 3000)).ok, true);
  await status("confirmed");
  assert.equal((await variantOf("volleyball")).stock, variant.stock - 1);
  await db.query("update product_variants set stock = 0 where id = $1", [variant.id]);
  await status("cancelled");
  await db.query("update product_variants set stock = 0 where id = $1", [variant.id]);
  await assert.rejects(status("pending"), /OUT_OF_STOCK/);
  await admin("admin_delete_order", { p_id: rows[0].id });
});

test("reviews wait for approval and know real buyers", async () => {
  const send = (phone?: string) =>
    call("submit_review", {
      p_slug: "matte-black-mug",
      p_name: "Sara",
      p_rating: 4,
      p_comment: "Good mug",
      p_phone: phone,
    });
  await send("0300 1234567");
  await send();
  assert.deepEqual(await call("get_reviews", { p_slug: "matte-black-mug" }), []);
  const { items } = await admin<{ items: { id: string; is_verified: boolean; product_name: string }[] }>(
    "admin_list",
    {
      p_table: "reviews",
      p_filter: "is_approved",
      p_value: "false",
    },
  );
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((r) => r.is_verified).sort(), [false, true]);
  assert.equal(items[0].product_name, "Matte Black Mug");
  await admin("admin_save", { p_table: "reviews", p_id: items[0].id, p_data: { is_approved: true } });
  const product = await call<{ rating: number; reviewCount: number }>("get_product", {
    p_slug: "matte-black-mug",
  });
  assert.equal(product.rating, 4);
  assert.equal(product.reviewCount, 1);
});

test("popups follow their dates and the version moves with every change", async () => {
  const version = () => call<number>("get_catalog_version");
  const before = await version();
  const id = await admin<string>("admin_save", {
    p_table: "popups",
    p_id: null,
    p_data: { name: "Late", title: "Late", ends_at: "2020-01-01T00:00:00Z" },
  });
  assert.ok((await version()) > before);
  const titles = async () => (await call<{ title: string }[]>("get_popups")).map((p) => p.title);
  assert.ok(!(await titles()).includes("Late"));
  await admin("admin_save", { p_table: "popups", p_id: id, p_data: { ends_at: null } });
  assert.ok((await titles()).includes("Late"));
  await admin("admin_delete", { p_table: "popups", p_id: id });
  assert.ok(!(await titles()).includes("Late"));
  await assert.rejects(admin("admin_save", { p_table: "orders", p_id: null, p_data: {} }), /UNKNOWN_TABLE/);
});

test("a product can be created, edited while it sells, and deleted", async () => {
  const { rows } = await db.query<{ id: string }>("select id from categories where slug = 'bags'");
  const base = {
    category_id: rows[0].id,
    name: "Test Bag",
    slug: "test-bag",
    price: 1000,
    specs: { Material: "Jute" },
  };
  const id = await admin<string>("admin_save_product", {
    p_id: null,
    p_data: {
      ...base,
      images: [{ url: "/a.webp" }, { url: "/b.webp" }],
      variants: [
        { options: { Color: "Red" }, stock: 10 },
        { options: { Color: "Blue" }, stock: 5 },
      ],
    },
  });
  type Saved = { images: { url: string }[]; variants: { id: string; stock: number }[] };
  const saved = await admin<Saved>("admin_product", { p_id: id });
  assert.deepEqual(
    saved.images.map((i) => i.url),
    ["/a.webp", "/b.webp"],
  );
  await order([{ variantId: saved.variants[0].id, quantity: 3 }], 3250);
  await admin("admin_save_product", {
    p_id: id,
    p_data: {
      ...base,
      images: [{ url: "/b.webp" }],
      variants: [{ id: saved.variants[0].id, options: { Color: "Red" }, stock: 12, stock_was: 10 }],
    },
  });
  const edited = await admin<Saved>("admin_product", { p_id: id });
  assert.deepEqual(
    edited.variants.map((v) => v.stock),
    [9],
  );
  assert.equal(edited.images.length, 1);
  await assert.rejects(
    admin("admin_save_product", { p_id: null, p_data: { ...base, variants: [{ stock: 1 }] } }),
    /duplicate key/,
  );
  await admin("admin_delete_product", { p_id: id });
  assert.equal(await call("get_product", { p_slug: "test-bag" }), null);
});

test("categories cannot loop or be deleted while in use", async () => {
  const { rows } = await db.query<{ id: string; slug: string }>(
    "select id, slug from categories where slug in ('home-kitchen', 'cookware')",
  );
  const parent = rows.find((r) => r.slug === "home-kitchen")!.id;
  const child = rows.find((r) => r.slug === "cookware")!.id;
  await assert.rejects(
    admin("admin_save", { p_table: "categories", p_id: parent, p_data: { parent_id: child } }),
    /CATEGORY_LOOP/,
  );
  await assert.rejects(admin("admin_delete", { p_table: "categories", p_id: child }), /foreign key|violates/);
});

type FullOrder = {
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  cancelledBy: string | null;
  courier: string | null;
  history: { event: string }[];
  items: { variantId: string; slug: string }[];
};
const read = (token: string) => call<FullOrder>("get_order", { p_token: token });
const idOf = async (token: string) =>
  (await db.query<{ id: string }>("select id from orders where access_token = $1", [token])).rows[0].id;

test("customers can cancel until the shop confirms, and the stock comes back", async () => {
  const before = await variantOf("wooden-chopping-board");
  const first = await order([{ variantId: before.id, quantity: 1 }], before.price + 250);
  await call("cancel_order", { p_token: first.accessToken });
  const cancelled = await read(first.accessToken);
  assert.deepEqual([cancelled.status, cancelled.cancelledBy], ["cancelled", "customer"]);
  assert.deepEqual(
    cancelled.history.map((h) => h.event),
    ["pending", "cancelled"],
  );
  assert.equal((await variantOf("wooden-chopping-board")).stock, before.stock);
  // Again changes nothing.
  await call("cancel_order", { p_token: first.accessToken });
  assert.equal((await variantOf("wooden-chopping-board")).stock, before.stock);

  const second = await order([{ variantId: before.id, quantity: 1 }], before.price + 250);
  await admin("admin_set_order_status", { p_id: await idOf(second.accessToken), p_status: "confirmed" });
  await assert.rejects(call("cancel_order", { p_token: second.accessToken }), /ORDER_ALREADY_CONFIRMED/);
  await assert.rejects(call("cancel_order", { p_token: randomUUID() }), /NOT_FOUND/);
  assert.equal((await read(second.accessToken)).status, "confirmed");
});

test("payment methods open with their details, and payments and couriers are shown", async () => {
  const item = await variantOf("wooden-chopping-board");
  const pay = (payment: string) =>
    call<{ accessToken: string }>("place_order", {
      p_idempotency_key: randomUUID(),
      p_customer: { ...customer, payment },
      p_items: [{ variantId: item.id, quantity: 1 }],
      p_expected_total: item.price + 250,
    });
  await assert.rejects(pay("bank"), /PAYMENT_INVALID/);
  await assert.rejects(pay("gold"), /PAYMENT_INVALID/);

  const settings = await admin<Record<string, unknown>>("admin_settings");
  await admin("admin_save_settings", { p_data: { ...settings, bank_details: "Test Bank 123", cod_enabled: false } });
  const { payments } = await call<{ payments: Record<string, string> }>("get_store_settings");
  assert.deepEqual(payments, { bank: "Test Bank 123" });
  await assert.rejects(pay("cod"), /PAYMENT_INVALID/);
  const { accessToken } = await pay("bank");
  await admin("admin_save_settings", { p_data: settings });

  const id = await idOf(accessToken);
  await admin("admin_set_payment", { p_id: id, p_status: "paid" });
  // Paid orders are not for the customer to cancel.
  await assert.rejects(call("cancel_order", { p_token: accessToken }), /ORDER_ALREADY_CONFIRMED/);
  await admin("admin_update_order", {
    p_id: id,
    p_data: { ...customer, customer_name: customer.name, courier: "TCS", tracking_number: "123" },
  });
  const bank = await read(accessToken);
  assert.deepEqual([bank.paymentMethod, bank.paymentStatus, bank.courier], ["bank", "paid", "TCS"]);
  assert.equal(bank.items[0].variantId, item.id);
  assert.equal(bank.items[0].slug, "wooden-chopping-board");

  // Cash is paid with the delivery.
  const cod = await pay("cod");
  await admin("admin_set_order_status", { p_id: await idOf(cod.accessToken), p_status: "delivered" });
  assert.equal((await read(cod.accessToken)).paymentStatus, "paid");
});

test("orders taken by phone use the same stock, fees and codes", async () => {
  const item = await variantOf("wooden-chopping-board");
  const [found] = await admin<{ id: string; price: number }[]>("admin_find_variants", { p_search: "chopping board" });
  assert.equal(found.price, item.price);
  const key = randomUUID();
  const create = () =>
    admin<string>("admin_create_order", {
      p_key: key,
      p_customer: customer,
      p_items: [{ variantId: item.id, quantity: 1 }],
      p_channel: "phone",
    });
  const id = await create();
  assert.equal(await create(), id);
  const saved = await admin<{ channel: string; total: number }>("admin_order", { p_id: id });
  assert.deepEqual([saved.channel, saved.total], ["phone", item.price + 250]);
  assert.equal((await variantOf("wooden-chopping-board")).stock, item.stock - 1);
});

test("profit: costs, discounts, couriers, unknown costs and privacy", async () => {
  type Profit = {
    sales: number;
    discounts: number;
    cost: number;
    delivery: number;
    profit: number;
    unknownPieces: number;
    daily: { total: number }[];
    products: { name: string; quantity: number; cost: number; profit: number }[];
    missing: { total: number };
  };
  const report = (delivered = false) => admin<Profit>("admin_profit", { p_days: 7, p_delivered: delivered });
  const { rows } = await db.query<{ id: string }>("select id from categories where slug = 'bags'");
  const data = {
    category_id: rows[0].id,
    name: "Profit Bag",
    slug: "profit-bag",
    price: 1000,
    variants: [
      { options: { Size: "S" }, stock: 20 },
      { options: { Size: "L" }, stock: 20, cost: 700 },
    ],
  };
  const id = await admin<string>("admin_save_product", { p_id: null, p_data: data });
  type Saved = { cost: number | null; variants: { id: string; cost: number | null; stock: number; options: object }[] };
  const [small, large] = (await admin<Saved>("admin_product", { p_id: id })).variants;
  const start = await report();

  // Sold before the cost was known: reported apart, not as pure profit.
  await order([{ variantId: small.id, quantity: 2 }], 2250);
  const unknown = await report();
  assert.equal(unknown.profit, start.profit);
  assert.equal(unknown.unknownPieces, start.unknownPieces + 2);

  // The cost arrives and the sale gets it: 2 x (1000 - 600).
  await admin("admin_set_cost", { p_product_id: id, p_cost: 600 });
  assert.equal((await report()).profit, start.profit + 800);
  assert.equal((await report()).missing.total, start.missing.total - 1);

  // A new purchase price leaves old sales alone. L has its own cost.
  await admin("admin_save_product", {
    p_id: id,
    p_data: {
      ...data,
      cost: 900,
      variants: [
        { ...small, stock_was: small.stock },
        { ...large, stock_was: large.stock, cost: 700 },
      ],
    },
  });
  assert.equal((await report()).profit, start.profit + 800);
  const saved = await admin<Saved>("admin_product", { p_id: id });
  assert.deepEqual([saved.cost, ...saved.variants.map((v) => v.cost)], [900, null, 700]);

  // 10% off one S (cost 900) and one L (cost 700): 2000 - 200 - 1600 = 200.
  const mixed = [small, large].map((v) => ({ variantId: v.id, quantity: 1 }));
  const second = await order(mixed, 2050, randomUUID(), "WELCOME10");
  assert.equal((await report()).profit, start.profit + 1000);

  // The courier took 400 for a delivery the customer paid 250 for.
  const orderId = await idOf(second.accessToken);
  const details = { ...customer, customer_name: customer.name, delivery_cost: 400 };
  await admin("admin_update_order", { p_id: orderId, p_data: details });
  const full = await report();
  assert.equal(full.profit, start.profit + 850);
  assert.equal(full.profit, full.sales - full.discounts - full.cost + full.delivery);
  assert.equal(
    full.daily.reduce((n, d) => n + d.total, 0),
    full.profit,
  );
  const bag = full.products.find((p) => p.name === "Profit Bag");
  assert.deepEqual([bag?.quantity, bag?.cost, bag?.profit], [4, 2800, 1000]);

  // Refused at the door: no sale, but the courier is still paid.
  await admin("admin_set_order_status", { p_id: orderId, p_status: "cancelled" });
  assert.equal((await report()).profit, start.profit + 400);
  // Only delivered orders: the first one is still on its way.
  assert.equal((await report(true)).products.find((p) => p.name === "Profit Bag"), undefined);

  // Customers never learn a cost.
  const seen = JSON.stringify([
    await call("get_product", { p_slug: "profit-bag" }),
    await call("get_order", { p_token: second.accessToken }),
  ]);
  assert.ok(!/cost/i.test(seen));
  await assert.rejects(call("cost_of", { p_product_id: id, p_variant_id: small.id }), /permission denied/);
  await admin("admin_delete_product", { p_id: id });
  assert.ok((await report()).products.some((p) => p.name === "Profit Bag"));
});

test("best sellers, top rated and the newest reviews", async () => {
  const best = await call<Card[]>("get_best_sellers", { p_limit: 5 });
  assert.ok(best.length > 0 && best.every((product) => product.inStock));
  const sorted = await call<List>("get_products", { p_sort: "best-selling", p_in_stock: true, p_limit: 5 });
  assert.equal(sorted.items[0].slug, best[0].slug);
  const { rows } = await db.query<{ slug: string }>(`
    insert into reviews (product_id, name, rating, comment, is_approved)
    select id, 'Sana', 5, 'Good quality board', true from products where slug = 'wooden-chopping-board' returning id`);
  assert.equal(rows.length, 1);
  assert.ok((await call<List>("get_products", { p_sort: "top-rated" })).items[0].slug);
  const reviews = await call<{ name: string; product: { slug: string } }[]>("get_latest_reviews");
  assert.ok(reviews.some((r) => r.name === "Sana" && r.product.slug === "wooden-chopping-board"));
});

test("sold-out products: requests, and open pages hear about it", async () => {
  const item = await variantOf("wooden-chopping-board");
  const version = () => call<number>("get_catalog_version");
  const stock = (n: number) => db.query("update product_variants set stock = $1 where id = $2", [n, item.id]);
  let last = await version();
  await stock(item.stock + 1);
  assert.equal(await version(), last);
  await stock(0);
  assert.ok((await version()) > last);
  last = await version();

  const ask = () => call("request_stock", { p_variant_id: item.id, p_phone: "0300-7654321" });
  await ask();
  await ask();
  type Requests = { total: number; items: { id: string; phone: string; stock: number }[] };
  const list = await admin<Requests>("admin_stock_requests");
  assert.deepEqual([list.total, list.items[0].phone], [1, "03007654321"]);
  const waiting = async () => (await admin<{ stockRequests: number }>("admin_pulse")).stockRequests;
  assert.equal(await waiting(), 0);
  await admin("admin_adjust_stock", { p_variant_id: item.id, p_change: 5 });
  assert.ok((await version()) > last);
  assert.equal(await waiting(), 1);
  await admin("admin_save", { p_table: "stock_requests", p_id: list.items[0].id, p_data: { is_done: true } });
  assert.equal(await waiting(), 0);
});

test("dashboard, lists, settings and login limit", async () => {
  type Dashboard = { revenue: number; orders: number; daily: { total: number }[]; topProducts: unknown[] };
  const dashboard = await admin<Dashboard>("admin_dashboard", { p_days: 7 });
  assert.equal(dashboard.daily.length, 7);
  assert.equal(
    dashboard.daily.reduce((n, d) => n + d.total, 0),
    dashboard.revenue,
  );
  assert.ok(dashboard.orders >= 3 && dashboard.topProducts.length > 0);
  const customers = await admin<{ items: { orders: number }[]; total: number }>("admin_customers");
  assert.equal(customers.total, 1);
  const orders = await admin<{ total: number }>("admin_orders", {
    p_search: "test cust",
    p_status: "pending",
  });
  assert.ok(orders.total >= 3);
  assert.equal((await admin<{ total: number }>("admin_products", { p_status: "out" })).total >= 1, true);
  assert.ok((await admin<{ total: number }>("admin_inventory", { p_low: true })).total > 0);

  const settings = await admin<Record<string, unknown>>("admin_settings");
  await admin("admin_save_settings", {
    p_data: { ...settings, phone: "0300 1234567", announcements: ["Hi"] },
  });
  const shown = await call<{ phone: string; announcements: string[] }>("get_store_settings");
  assert.deepEqual([shown.phone, shown.announcements], ["0300 1234567", ["Hi"]]);

  const allowed = () => admin<boolean>("admin_login_allowed", { p_ip: "1.2.3.4" });
  for (let i = 0; i < 10; i++) {
    assert.equal(await allowed(), true);
    await admin("admin_login_failed", { p_ip: "1.2.3.4" });
  }
  assert.equal(await allowed(), false);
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
