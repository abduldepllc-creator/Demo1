// npm run db:check
//
// Applies every migration + the seed to an in-memory PostgreSQL (PGlite) and
// checks the security rules: tenant isolation, role permissions, cost-price
// hiding, guard triggers and the sale functions. No Supabase account needed.
//
// Run it after every change to supabase/migrations or supabase/seed.

import { asUser, createLocalDb } from "./local-db.mjs";

const U = {
  superAdmin: "30000000-0000-4000-8000-000000000001",
  gvOwner: "30000000-0000-4000-8000-000000000011",
  gvCashier1: "30000000-0000-4000-8000-000000000012",
  gvCashier2: "30000000-0000-4000-8000-000000000013",
  cmhOwner: "30000000-0000-4000-8000-000000000021",
  cmhCashier: "30000000-0000-4000-8000-000000000022",
  sbOwner: "30000000-0000-4000-8000-000000000031",
};
const SHOP = {
  gv: "20000000-0000-4000-8000-000000000001",
  cmh: "20000000-0000-4000-8000-000000000002",
  sb: "20000000-0000-4000-8000-000000000003",
};
const P = {
  bananas: "50000000-0000-4000-8000-000000000101",
  milk: "50000000-0000-4000-8000-000000000104",
  chocolate: "50000000-0000-4000-8000-000000000113", // 0 stock
  cmhCharger: "50000000-0000-4000-8000-000000000203",
};

let passed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`  ✗ ${name}\n      ${error.message}`);
  }
}

function assertEqual(actual, expected, label = "value") {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, got ${actual}`);
}

async function count(tx, sql, params) {
  const { rows } = await tx.query(`select count(*)::int as n from (${sql}) q`, params);
  return rows[0].n;
}

/** Expect the statement to raise an error whose message matches `pattern`. */
async function expectError(tx, sql, params, pattern) {
  // Savepoint so the surrounding test transaction survives the error.
  await tx.exec("savepoint expect_error");
  try {
    await tx.query(sql, params);
  } catch (error) {
    await tx.exec("rollback to savepoint expect_error");
    if (pattern && !pattern.test(error.message)) {
      throw new Error(`Wrong error. Expected ${pattern}, got: ${error.message}`);
    }
    return;
  }
  throw new Error(`Expected an error but the statement succeeded: ${sql}`);
}

console.log("\nBuilding database (migrations + seed)…");
const db = await createLocalDb({ log: (m) => console.log(`  ${m}`) });

// ---------------------------------------------------------------------------
console.log("\nData integrity");
// ---------------------------------------------------------------------------
await test("every seeded auth user got a profile", async () => {
  const { rows } = await db.query(
    "select (select count(*) from auth.users)::int as users, (select count(*) from public.profiles)::int as profiles",
  );
  assertEqual(rows[0].profiles, rows[0].users, "profiles");
});

await test("stock of every product equals the sum of its inventory movements", async () => {
  const n = await count(
    db,
    `select p.id from public.products p
     left join public.inventory_movements m on m.product_id = p.id
     group by p.id, p.stock_quantity
     having p.stock_quantity <> coalesce(sum(m.quantity_change), 0)`,
  );
  assertEqual(n, 0, "products with mismatched stock");
});

await test("sale totals equal the sum of their line totals", async () => {
  const n = await count(
    db,
    `select s.id from public.sales s join public.sale_items i on i.sale_id = s.id
     group by s.id, s.total having s.total <> sum(i.line_total)`,
  );
  assertEqual(n, 0, "sales with mismatched totals");
});

await test("receipt numbers are sequential per shop", async () => {
  const { rows } = await db.query(
    "select string_agg(receipt_number, ',' order by receipt_number) as r from public.sales where shop_id = $1",
    [SHOP.gv],
  );
  assertEqual(rows[0].r, "GV-000001,GV-000002,GV-000003,GV-000004,GV-000005,GV-000006", "receipts");
});

await test("every shop uses PKR; new shops default to it and nothing else is accepted", async () => {
  assertEqual(
    await count(db, "select id from public.shops where currency <> 'PKR'"),
    0,
    "shops not in PKR",
  );
  await db.transaction(async (tx) => {
    await expectError(
      tx,
      "update public.shops set currency = 'USD' where id = $1",
      [SHOP.gv],
      /shops_currency_is_pkr/,
    );
    const { rows } = await tx.query(
      "insert into public.shops (name, slug) values ('Default Shop', 'default-shop') returning currency",
    );
    assertEqual(rows[0].currency, "PKR", "default currency");
    await tx.rollback();
  });
});

// ---------------------------------------------------------------------------
console.log("\nSigned-out visitors (anon)");
// ---------------------------------------------------------------------------
await test("anon cannot read any table", async () => {
  await asUser(db, null, async (tx) => {
    for (const table of ["shops", "products", "sales", "profiles", "plans"]) {
      await expectError(tx, `select * from public.${table}`, [], /permission denied/);
    }
  });
});

await test("anon cannot call business functions", async () => {
  await asUser(db, null, async (tx) => {
    await expectError(tx, "select public.get_platform_stats()", [], /permission denied/);
    await expectError(tx, "select public.open_shift(0)", [], /permission denied/);
  });
});

// ---------------------------------------------------------------------------
console.log("\nTenant isolation");
// ---------------------------------------------------------------------------
await test("Green Valley owner sees only Green Valley data", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    assertEqual(await count(tx, "select * from public.shops"), 1, "shops");
    assertEqual(
      await count(tx, "select * from public.products where shop_id <> $1", [SHOP.gv]),
      0,
      "foreign products",
    );
    assertEqual(await count(tx, "select * from public.products"), 13, "own products");
    assertEqual(
      await count(tx, "select * from public.sales where shop_id <> $1", [SHOP.gv]),
      0,
      "foreign sales",
    );
    assertEqual(
      await count(tx, "select * from public.customers where shop_id <> $1", [SHOP.gv]),
      0,
      "foreign customers",
    );
    assertEqual(
      await count(tx, "select * from public.profiles where shop_id is distinct from $1", [SHOP.gv]),
      0,
      "foreign profiles",
    );
  });
});

await test("City Mobile owner sees none of Green Valley's rows", async () => {
  await asUser(db, U.cmhOwner, async (tx) => {
    for (const table of [
      "products",
      "sales",
      "sale_items",
      "customers",
      "categories",
      "inventory_movements",
      "product_costs",
    ]) {
      assertEqual(
        await count(tx, `select * from public.${table} where shop_id = $1`, [SHOP.gv]),
        0,
        table,
      );
    }
  });
});

await test("a shop admin cannot create rows in another shop", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    await expectError(
      tx,
      "insert into public.categories (shop_id, name) values ($1, 'Hack')",
      [SHOP.cmh],
      /row-level security/,
    );
  });
});

await test("a shop admin cannot update another shop's products (0 rows affected)", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    const r = await tx.query("update public.products set sell_price = 0 where id = $1", [
      P.cmhCharger,
    ]);
    assertEqual(r.affectedRows, 0, "rows updated");
  });
});

await test("a sale cannot reference another shop's product", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    await tx.query("select public.open_shift(0)");
    await expectError(
      tx,
      "select public.create_sale($1::jsonb, 'cash', 1000)",
      [JSON.stringify([{ product_id: P.cmhCharger, quantity: 1 }])],
      /not available/,
    );
  });
});

// ---------------------------------------------------------------------------
console.log("\nSuspended shop");
// ---------------------------------------------------------------------------
await test("suspended shop owner can see their shop row but no business data", async () => {
  await asUser(db, U.sbOwner, async (tx) => {
    const { rows } = await tx.query("select status from public.shops");
    assertEqual(rows.length, 1, "shop rows");
    assertEqual(rows[0].status, "suspended", "status");
    assertEqual(await count(tx, "select * from public.products"), 0, "products");
    await expectError(tx, "select public.open_shift(0)", [], /suspended/);
  });
});

// ---------------------------------------------------------------------------
console.log("\nCashier restrictions");
// ---------------------------------------------------------------------------
await test("cashier can read products but never cost prices", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    assertEqual(await count(tx, "select * from public.products"), 13, "products");
    assertEqual(await count(tx, "select * from public.product_costs"), 0, "product_costs");
    assertEqual(await count(tx, "select * from public.sale_item_costs"), 0, "sale_item_costs");
  });
});

await test("cashier sees only their own sales", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    assertEqual(
      await count(tx, "select * from public.sales where cashier_id <> $1", [U.gvCashier1]),
      0,
      "others' sales",
    );
    assertEqual(await count(tx, "select * from public.sales"), 4, "own sales");
    assertEqual(
      await count(
        tx,
        "select i.* from public.sale_items i join public.sales s on s.id = i.sale_id where s.cashier_id <> $1",
        [U.gvCashier1],
      ),
      0,
      "others' sale items",
    );
  });
});

await test("cashier cannot see inventory movements, subscriptions or other staff", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    assertEqual(await count(tx, "select * from public.inventory_movements"), 0, "movements");
    assertEqual(await count(tx, "select * from public.subscriptions"), 0, "subscriptions");
    assertEqual(await count(tx, "select * from public.profiles"), 1, "profiles (only self)");
  });
});

await test("cashier cannot create, edit or delete products", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    await expectError(
      tx,
      "insert into public.products (shop_id, name, sell_price) values ($1, 'X', 1)",
      [SHOP.gv],
      /row-level security/,
    );
    const upd = await tx.query("update public.products set sell_price = 0.01 where id = $1", [
      P.milk,
    ]);
    assertEqual(upd.affectedRows, 0, "rows updated");
    const del = await tx.query("delete from public.products where id = $1", [P.milk]);
    assertEqual(del.affectedRows, 0, "rows deleted");
  });
});

await test("cashier cannot insert sales directly (must use create_sale)", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    await expectError(
      tx,
      "insert into public.sales (shop_id, receipt_number, payment_method) values ($1, 'FAKE-1', 'cash')",
      [SHOP.gv],
      /row-level security/,
    );
  });
});

await test("cashier cannot promote themselves or raise their discount limit", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    await expectError(
      tx,
      "update public.profiles set role = 'shop_admin' where id = $1",
      [U.gvCashier1],
      /role or shop/,
    );
    await expectError(
      tx,
      "update public.profiles set max_discount_percent = 100 where id = $1",
      [U.gvCashier1],
      /own access/,
    );
    await tx.query("update public.profiles set full_name = 'Sam T.' where id = $1", [U.gvCashier1]);
  });
});

await test("cashier cannot void sales", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    const { rows } = await tx.query(
      "select id from public.sales where status = 'completed' limit 1",
    );
    await expectError(tx, "select public.void_sale($1, 'test')", [rows[0].id], /permission/);
  });
});

// ---------------------------------------------------------------------------
console.log("\nSales rules (create_sale)");
// ---------------------------------------------------------------------------
await test("cashier without an open shift cannot sell", async () => {
  await asUser(db, U.gvCashier1, async (tx) => {
    await expectError(
      tx,
      "select public.create_sale($1::jsonb, 'cash', 100)",
      [JSON.stringify([{ product_id: P.milk, quantity: 1 }])],
      /Open a shift/,
    );
  });
});

await test("discount above the cashier's limit is rejected", async () => {
  await asUser(db, U.gvCashier2, async (tx) => {
    // Priya's limit is 5%. Milk Rs 280 → Rs 130 discount is ~46%.
    await expectError(
      tx,
      "select public.create_sale($1::jsonb, 'cash', 1000)",
      [JSON.stringify([{ product_id: P.milk, quantity: 1, discount_amount: 130 }])],
      /exceeds your limit/,
    );
  });
});

await test("selling more than the stock is rejected", async () => {
  await asUser(db, U.gvCashier2, async (tx) => {
    await expectError(
      tx,
      "select public.create_sale($1::jsonb, 'cash', 100)",
      [JSON.stringify([{ product_id: P.chocolate, quantity: 1 }])],
      /Not enough stock/,
    );
  });
});

await test("underpayment is rejected", async () => {
  await asUser(db, U.gvCashier2, async (tx) => {
    await expectError(
      tx,
      "select public.create_sale($1::jsonb, 'cash', 0.01)",
      [JSON.stringify([{ product_id: P.milk, quantity: 1 }])],
      /less than the total/,
    );
  });
});

await test("a valid sale uses database prices, deducts stock and hides cost from cashier", async () => {
  await asUser(db, U.gvCashier2, async (tx) => {
    const before = (
      await tx.query("select stock_quantity from public.products where id = $1", [P.bananas])
    ).rows[0];
    // Note: "select * from fn()" — NOT "select (fn()).*", which would run the
    // function once per output column.
    const { rows } = await tx.query(
      "select * from public.create_sale($1::jsonb, 'cash', 500)",
      [JSON.stringify([{ product_id: P.bananas, quantity: 2, unit_price: 0.01 }])], // unit_price is ignored
    );
    const sale = rows[0];
    assertEqual(sale.subtotal, "400.00", "subtotal (2 × 200.00)");
    assertEqual(sale.tax_total, "72.00", "tax (18%)");
    assertEqual(sale.total, "472.00", "total");
    assertEqual(sale.change_due, "28.00", "change");
    const after = (
      await tx.query("select stock_quantity from public.products where id = $1", [P.bananas])
    ).rows[0];
    assertEqual(Number(before.stock_quantity) - Number(after.stock_quantity), 2, "stock deducted");
    assertEqual(
      await count(tx, "select * from public.sale_item_costs"),
      0,
      "costs visible to cashier",
    );
  });
});

// ---------------------------------------------------------------------------
console.log("\nShop admin rules");
// ---------------------------------------------------------------------------
await test("shop admin sees costs and all sales of their shop", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    assertEqual(await count(tx, "select * from public.product_costs"), 13, "product_costs");
    assertEqual(await count(tx, "select * from public.sales"), 6, "sales");
  });
});

await test("shop admin cannot change shop status or receipt counter", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    await expectError(
      tx,
      "update public.shops set status = 'suspended' where id = $1",
      [SHOP.gv],
      /managed by the platform/,
    );
    await expectError(
      tx,
      "update public.shops set next_receipt_number = 1 where id = $1",
      [SHOP.gv],
      /managed by the platform/,
    );
    await tx.query("update public.shops set receipt_footer = 'See you soon' where id = $1", [
      SHOP.gv,
    ]);
  });
});

await test("stock can only change through inventory movements", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    await expectError(
      tx,
      "update public.products set stock_quantity = 999 where id = $1",
      [P.milk],
      /inventory movement/,
    );
    await tx.query(
      "insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, created_by) values ($1, $2, 'purchase', 10, $3)",
      [SHOP.gv, P.milk, U.gvOwner],
    );
    await expectError(
      tx,
      "insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, created_by) values ($1, $2, 'sale', -1, $3)",
      [SHOP.gv, P.milk, U.gvOwner],
      /row-level security/,
    );
  });
});

await test("shop admin can manage cashiers but not other admins or roles", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    const r = await tx.query("update public.profiles set max_discount_percent = 15 where id = $1", [
      U.gvCashier1,
    ]);
    assertEqual(r.affectedRows, 1, "cashier updated");
    await expectError(
      tx,
      "update public.profiles set role = 'shop_admin' where id = $1",
      [U.gvCashier1],
      /role or shop/,
    );
    const other = await tx.query("update public.profiles set full_name = 'x' where id = $1", [
      U.cmhCashier,
    ]);
    assertEqual(other.affectedRows, 0, "other shop's cashier updated");
  });
});

await test("shop admin can void a sale and the stock comes back", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    const { rows } = await tx.query(
      `select s.id, i.product_id, i.quantity from public.sales s
       join public.sale_items i on i.sale_id = s.id
       where s.status = 'completed' and s.receipt_number = 'GV-000001' and i.product_id = $1`,
      [P.milk],
    );
    const before = (
      await tx.query("select stock_quantity from public.products where id = $1", [P.milk])
    ).rows[0];
    await tx.query("select public.void_sale($1, 'Test void')", [rows[0].id]);
    const after = (
      await tx.query("select stock_quantity from public.products where id = $1", [P.milk])
    ).rows[0];
    assertEqual(
      Number(after.stock_quantity) - Number(before.stock_quantity),
      Number(rows[0].quantity),
      "stock returned",
    );
    await expectError(tx, "select public.void_sale($1, 'again')", [rows[0].id], /Only completed/);
  });
});

await test("shop admin cannot call platform stats", async () => {
  await asUser(db, U.gvOwner, async (tx) => {
    await expectError(tx, "select * from public.get_platform_stats()", [], /platform admin/);
  });
});

// ---------------------------------------------------------------------------
console.log("\nSuper admin");
// ---------------------------------------------------------------------------
await test("super admin sees all shops, plans and subscriptions", async () => {
  await asUser(db, U.superAdmin, async (tx) => {
    assertEqual(await count(tx, "select * from public.shops"), 3, "shops");
    assertEqual(await count(tx, "select * from public.subscriptions"), 3, "subscriptions");
    assertEqual(await count(tx, "select * from public.profiles"), 7, "profiles");
  });
});

await test("super admin does not read shops' business rows directly", async () => {
  await asUser(db, U.superAdmin, async (tx) => {
    for (const table of ["products", "sales", "customers", "product_costs"]) {
      assertEqual(await count(tx, `select * from public.${table}`), 0, table);
    }
  });
});

await test("super admin gets per-shop aggregates from get_platform_stats()", async () => {
  await asUser(db, U.superAdmin, async (tx) => {
    const { rows } = await tx.query("select * from public.get_platform_stats() order by shop_name");
    assertEqual(rows.length, 3, "rows");
    const gv = rows.find((r) => r.shop_id === SHOP.gv);
    assertEqual(Number(gv.sales_count_30d), 5, "GV completed sales");
    assertEqual(gv.revenue_30d, "5912.90", "GV revenue");
  });
});

await test("super admin can suspend a shop, which cuts off its users", async () => {
  await asUser(db, U.superAdmin, async (tx) => {
    await tx.query("update public.shops set status = 'suspended' where id = $1", [SHOP.cmh]);
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U.cmhOwner]);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: U.cmhOwner }),
    ]);
    assertEqual(
      await count(tx, "select * from public.products"),
      0,
      "products visible after suspension",
    );
  });
});

// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failures.length} failed\n`);
await db.close();
if (failures.length) process.exit(1);
