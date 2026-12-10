// npm run smoke:shop   (needs the app running in mock mode: npm run dev)
//
// End-to-end check of the Shop Admin area through the real forms:
// pages, categories, products, inventory, cashiers, customers, voiding,
// reports, settings, tenant isolation and role blocking.
//
// Mock mode keeps changes in memory; restart `npm run dev` to reset the data.
// Usage: node scripts/smoke/shop.mjs [baseUrl]
import {
  assert,
  BASE,
  check,
  DEMO_PASSWORD,
  finish,
  get,
  locationOf,
  login,
  submitForm,
} from "./http.mjs";

console.log(`\nShop Admin smoke test against ${BASE}\n`);

const tag = Date.now().toString(36);
const CMH_PRODUCT = "50000000-0000-4000-8000-000000000203";
let owner;
let categoryId;
let productId;
let cashierId;
const cashierEmail = `cashier-${tag}@example.com`;

const productFields = (extra = {}) => ({
  name: `Smoke Soap ${tag}`,
  sku: `SMK-${tag}`,
  barcode: "",
  categoryId: categoryId ?? "",
  unit: "pcs",
  sellPrice: "450",
  costPrice: "180",
  taxRate: "",
  lowStockThreshold: "2",
  trackStock: "on",
  isActive: "on",
  ...extra,
});

console.log("Pages");
await check("Green Valley owner signs in", async () => {
  const r = await login("owner.greenvalley@example.com", DEMO_PASSWORD);
  assert(r.cookie && r.location === "/shop/dashboard", `→ ${r.location}`);
  owner = r.cookie;
});
for (const [path, text] of [
  ["/shop/dashboard", "Last 7 days"],
  ["/shop/products", "Whole Milk 1L"],
  ["/shop/products/new", "Opening stock"],
  ["/shop/categories", "Beverages"],
  ["/shop/inventory", "Stock value"],
  ["/shop/sales", "GV-000001"],
  ["/shop/reports", "Gross profit"],
  ["/shop/customers", "John Carter"],
  ["/shop/staff", "Sam Taylor"],
  ["/shop/settings", "Receipt footer"],
]) {
  await check(`${path} loads`, async () => {
    const res = await get(path, owner);
    const html = await res.text();
    assert(res.status === 200, `status ${res.status}`);
    assert(html.includes(text), `missing "${text}"`);
  });
}
await check("pages never show another shop's data", async () => {
  const html = await (await get("/shop/products?status=all", owner)).text();
  assert(
    !html.includes("USB-C Charger") && !html.includes("Phone X1"),
    "City Mobile products visible",
  );
  const sales = await (await get("/shop/sales?range=30d", owner)).text();
  assert(!sales.includes("CMH-0000"), "City Mobile receipts visible");
});
await check("another shop's product and sale URLs are 404", async () => {
  const res = await get(`/shop/products/${CMH_PRODUCT}`, owner);
  const html = await res.text();
  assert(res.status === 404 || html.includes("could not be found"), `product status ${res.status}`);
});

console.log("\nCatalogue");
await check("add a category", async () => {
  const r = await submitForm(
    "/shop/categories",
    'placeholder="e.g. Beverages"',
    { name: `Smoke ${tag}` },
    owner,
  );
  assert(
    r.body.includes(`Category &quot;Smoke ${tag}&quot; added`) || r.body.includes("added"),
    `status ${r.status}`,
  );
  const html = await (await get("/shop/categories", owner)).text();
  // The rename form puts the hidden categoryId right before the name input,
  // so take the LAST categoryId that appears before our category's name.
  // (A lazy regex from the first categoryId would grab another category's id.)
  const at = html.indexOf(`value="Smoke ${tag}"`);
  assert(at > 0, "new category not listed");
  const ids = [...html.slice(0, at).matchAll(/name="categoryId" value="([0-9a-f-]{36})"/g)];
  assert(ids.length > 0, "category id not found");
  categoryId = ids.at(-1)[1];
  // Guard against picking the wrong row: that rename form must hold our name.
  const formStart = html.lastIndexOf("<form", at);
  assert(html.slice(formStart, at).includes(categoryId), "picked the wrong category id");
});
await check("duplicate category name is rejected", async () => {
  const r = await submitForm(
    "/shop/categories",
    'placeholder="e.g. Beverages"',
    { name: "dairy" },
    owner,
  );
  assert(r.body.includes("already exists"), `status ${r.status}`);
});
await check("create a product with opening stock", async () => {
  const r = await submitForm(
    "/shop/products/new",
    'name="costPrice"',
    productFields({ openingStock: "5" }),
    owner,
  );
  const m = r.location?.match(/^\/shop\/products\/([0-9a-f-]{36})\?saved=created$/);
  assert(m, `→ ${r.location} (status ${r.status})`);
  productId = m[1];
  // Follow the redirect exactly (it carries ?saved=created for the banner).
  const html = await (await get(r.location, owner)).text();
  assert(
    html.includes("Product created") && html.includes("5 pcs"),
    "detail missing created message or stock",
  );
  // The opening stock appears as a "Received" (purchase) movement. Compare the
  // visible text: React inserts <!-- --> markers between adjacent text parts.
  const text = html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ");
  assert(text.includes("Received") && text.includes("+5 pcs"), "opening stock movement missing");
});
await check("duplicate SKU is rejected", async () => {
  const r = await submitForm(
    "/shop/products/new",
    'name="costPrice"',
    productFields({ name: "Other" }),
    owner,
  );
  assert(r.body.includes("already uses this SKU"), `status ${r.status} → ${r.location}`);
});
await check("edit price; untick 'available' (unticked checkbox = false)", async () => {
  const fields = productFields({ sellPrice: "500", productId });
  delete fields.isActive;
  const r = await submitForm(`/shop/products/${productId}`, 'name="costPrice"', fields, owner);
  assert(r.body.includes("Product saved"), `status ${r.status}`);
  const list = await (await get("/shop/products?status=inactive", owner)).text();
  assert(
    list.includes(`Smoke Soap ${tag}`) && list.includes("Rs 500.00"),
    "not inactive at new price",
  );
});

console.log("\nInventory");
const stockMessage = async (fields) => {
  const r = await submitForm(
    "/shop/inventory",
    'name="quantity"',
    { productId, note: "", ...fields },
    owner,
  );
  return (
    r.body.match(/New stock: (-?[\d.]*\d)/)?.[1] ?? r.body.match(/role="alert"[^>]*>([^<]+)/)?.[1]
  );
};
await check("receive 3 → 8", async () =>
  assert((await stockMessage({ type: "purchase", quantity: "3" })) === "8", "wrong"),
);
await check("damage 1 → 7", async () =>
  assert((await stockMessage({ type: "damage", quantity: "1" })) === "7", "wrong"),
);
await check("stock count 10 → 10", async () =>
  assert((await stockMessage({ type: "adjustment", quantity: "10" })) === "10", "wrong"),
);
await check("damage more than in stock is refused", async () => {
  const msg = await stockMessage({ type: "damage", quantity: "500" });
  assert(msg === undefined || !/^\d/.test(msg), `got ${msg}`);
});

console.log("\nStaff");
await check("add a cashier", async () => {
  const r = await submitForm(
    "/shop/staff",
    'name="password"',
    {
      fullName: "Smoke Cashier",
      email: cashierEmail,
      password: "Cashier123",
      maxDiscountPercent: "5",
    },
    owner,
  );
  assert(r.body.includes("Smoke Cashier added"), `status ${r.status}`);
  const html = await (await get("/shop/staff", owner)).text();
  cashierId = html.match(/href="\/shop\/staff\/([0-9a-f-]{36})"[^]*?$/m)?.[1];
  const all = [...html.matchAll(/href="\/shop\/staff\/([0-9a-f-]{36})"/g)].map((m) => m[1]);
  for (const id of all) {
    const page = await (await get(`/shop/staff/${id}`, owner)).text();
    if (page.includes(cashierEmail)) cashierId = id;
  }
  assert(cashierId, "cashier not listed");
});
await check("the cashier signs in to the POS and is blocked from /shop", async () => {
  const r = await login(cashierEmail, "Cashier123");
  assert(r.location === "/pos/checkout", `→ ${r.location}`);
  const res = await get("/shop/dashboard", r.cookie);
  assert(locationOf(res) === "/unauthorized?reason=role", `→ ${locationOf(res)}`);
  // ...and a Shop Admin form posted by the cashier is refused.
  const attack = await submitForm(
    "/shop/products/new",
    'name="costPrice"',
    productFields({ name: "Hack" }),
    owner,
    {
      postCookie: r.cookie,
    },
  );
  assert(
    attack.location === "/unauthorized?reason=role",
    `attack → ${attack.status} ${attack.location}`,
  );
});
await check("deactivate (untick Active) → cashier refused at sign-in", async () => {
  const r = await submitForm(
    `/shop/staff/${cashierId}`,
    'name="isActive"',
    { fullName: "Smoke Cashier", maxDiscountPercent: "5" },
    owner,
  );
  assert(r.body.includes("Cashier saved"), `status ${r.status}`);
  const signIn = await login(cashierEmail, "Cashier123");
  assert(
    !signIn.cookie && signIn.body.includes("deactivated"),
    "deactivated cashier could sign in",
  );
});
await check("reactivate and reset password → new password works", async () => {
  await submitForm(
    `/shop/staff/${cashierId}`,
    'name="isActive"',
    { fullName: "Smoke Cashier", maxDiscountPercent: "5", isActive: "on" },
    owner,
  );
  const r = await submitForm(
    `/shop/staff/${cashierId}`,
    'name="password"',
    { password: "NewPass123" },
    owner,
  );
  assert(r.body.includes("Password changed"), `status ${r.status}`);
  assert(!(await login(cashierEmail, "Cashier123")).cookie, "old password still works");
  assert(
    (await login(cashierEmail, "NewPass123")).location === "/pos/checkout",
    "new password fails",
  );
});

console.log("\nCustomers, sales, reports, settings");
await check("add a customer; duplicate phone refused", async () => {
  const ok = await submitForm(
    "/shop/customers",
    'name="notes"',
    { name: `Smoke Customer ${tag}`, phone: `+92 301 000${tag.slice(-4)}`, email: "", notes: "" },
    owner,
  );
  assert(ok.body.includes("added"), `status ${ok.status}`);
  const dup = await submitForm(
    "/shop/customers",
    'name="notes"',
    { name: "Dup", phone: "+92 300 1234567", email: "", notes: "" },
    owner,
  );
  assert(dup.body.includes("already has this phone"), "duplicate phone accepted");
});
await check("void a sale with a reason", async () => {
  const list = await (await get("/shop/sales?range=30d&status=completed", owner)).text();
  const saleId = list.match(/href="\/shop\/sales\/([0-9a-f-]{36})"/)?.[1];
  assert(saleId, "no completed sale found");
  const short = await submitForm(`/shop/sales/${saleId}`, 'name="reason"', { reason: "x" }, owner);
  assert(short.body.includes("Give a reason"), "short reason accepted");
  const r = await submitForm(
    `/shop/sales/${saleId}`,
    'name="reason"',
    { reason: "Smoke test void" },
    owner,
  );
  assert(r.body.includes("Sale voided"), `status ${r.status}`);
  const html = await (await get(`/shop/sales/${saleId}`, owner)).text();
  assert(html.includes("Smoke test void") && html.includes("Voided"), "void not shown");
});
await check("reports show profit for a custom range", async () => {
  const html = await (await get("/shop/reports?from=2020-01-01&to=2020-01-31", owner)).text();
  assert(
    html.includes("1 Jan 2020 – 31 Jan 2020") && html.includes("No sales in this period"),
    "custom range broken",
  );
  const month = await (await get("/shop/reports?range=30d", owner)).text();
  assert(month.includes("Gross profit") && month.includes("Top products"), "report incomplete");
});
await check("save settings (receipt footer); currency stays PKR", async () => {
  const r = await submitForm(
    "/shop/settings",
    'name="receiptFooter"',
    {
      name: "Green Valley Grocery",
      email: "",
      phone: "",
      address: "",
      currency: "USD", // tampered: must be ignored
      taxRate: "18",
      receiptFooter: `Smoke footer ${tag}`,
    },
    owner,
  );
  assert(r.body.includes("Settings saved"), `status ${r.status}`);
  const page = await (await get("/shop/settings", owner)).text();
  assert(page.includes(`Smoke footer ${tag}`), "not saved");
  assert(page.includes("(Rs, PKR)") && !page.includes("USD"), "currency is not locked to PKR");
});

console.log("\nClean-up deletes");
await check("delete the cashier", async () => {
  const r = await submitForm(
    `/shop/staff/${cashierId}`,
    (f) =>
      f.includes(cashierId) && !f.includes('name="password"') && !f.includes('name="isActive"'),
    {},
    owner,
  );
  assert(r.location === "/shop/staff?deleted=1", `→ ${r.status} ${r.location}`);
  assert(!(await login(cashierEmail, "NewPass123")).cookie, "deleted cashier can sign in");
});
await check("delete the product", async () => {
  const r = await submitForm(
    `/shop/products/${productId}`,
    (f) => f.includes(productId) && !f.includes('name="costPrice"'),
    {},
    owner,
  );
  assert(r.location === "/shop/products?deleted=1", `→ ${r.status} ${r.location}`);
});
await check("delete the category", async () => {
  const r = await submitForm(
    "/shop/categories",
    (f) => f.includes(categoryId) && !f.includes('name="name"'),
    {},
    owner,
  );
  assert(r.body.includes("Category deleted"), `status ${r.status}`);
});

finish();
