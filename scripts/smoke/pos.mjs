// npm run smoke:pos   (needs the app running in mock mode: npm run dev)
//
// End-to-end check of the cashier POS: shifts, selling through the real
// "Complete sale" Server Action, discount and stock limits, receipts and
// reprints, closing with a cash count, and who may see what.
//
// Mock mode keeps changes in memory; restart `npm run dev` to reset the data.
// Usage: node scripts/smoke/pos.mjs [baseUrl]
import {
  assert,
  BASE,
  callAction,
  check,
  DEMO_PASSWORD,
  finish,
  get,
  login,
  submitForm,
} from "./http.mjs";

console.log(`\nPOS smoke test against ${BASE}\n`);

const MILK = "50000000-0000-4000-8000-000000000104"; // 1.10 + 5% tax
const WATER = "50000000-0000-4000-8000-000000000110"; // 0.80, 0% tax
const CHOCOLATE = "50000000-0000-4000-8000-000000000113"; // out of stock
const CHECKOUT_DIR = "(cashier)/pos/checkout";
const visibleText = (html) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ");

const sell = (cookie, items, extra = {}) =>
  callAction(
    "/pos/checkout",
    CHECKOUT_DIR,
    "completeSaleAction",
    [{ items, paymentMethod: "cash", amountPaid: 50, customerId: null, notes: null, ...extra }],
    cookie,
  );

let priya; // cashier with an open shift (max discount 5%)
let sam; // cashier without a shift (max discount 10%)
let saleId;

console.log("Checkout screen");
await check("cashier with an open shift sees the till", async () => {
  priya = (await login("cashier2.greenvalley@example.com", DEMO_PASSWORD)).cookie;
  const res = await get("/pos/checkout", priya);
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(
    html.includes("Whole Milk 1L") && html.includes("Your discount limit: 5%"),
    "till incomplete",
  );
  assert(html.includes("shift open since"), "shift status missing");
});
await check("the till page contains no cost data at all", async () => {
  const html = await (await get("/pos/checkout", priya)).text();
  assert(!/cost_?price|unit_?cost|costPrice/i.test(html), "cost data found in the page");
});

console.log("\nSelling");
await check("complete a sale: database prices, tax and change", async () => {
  const r = await sell(
    priya,
    [
      { productId: MILK, quantity: 2, discountAmount: 0 },
      { productId: WATER, quantity: 3, discountAmount: 0 },
    ],
    { amountPaid: 10 },
  );
  // Milk 2.20 + 5% tax 0.11 = 2.31; water 2.40, no tax → 4.71; change 5.29
  assert(r.ok === true, JSON.stringify(r));
  assert(r.total === 4.71 && r.changeDue === 5.29, `total ${r.total} change ${r.changeDue}`);
  assert(/^GV-\d{6}$/.test(r.receiptNumber), r.receiptNumber);
  saleId = r.saleId;
});
await check("discount above the cashier's 5% limit is refused", async () => {
  const r = await sell(priya, [{ productId: MILK, quantity: 1, discountAmount: 0.5 }]);
  assert(r.ok === false && r.error.includes("exceeds your limit of 5%"), JSON.stringify(r));
});
await check("discount exactly at the limit is allowed", async () => {
  const r = await sell(priya, [{ productId: MILK, quantity: 2, discountAmount: 0.11 }]);
  assert(r.ok === true, JSON.stringify(r));
});
await check("out-of-stock product is refused", async () => {
  const r = await sell(priya, [{ productId: CHOCOLATE, quantity: 1, discountAmount: 0 }]);
  assert(r.ok === false && r.error.includes("Not enough stock"), JSON.stringify(r));
});
await check("underpayment is refused", async () => {
  const r = await sell(priya, [{ productId: MILK, quantity: 1, discountAmount: 0 }], {
    amountPaid: 0.5,
  });
  assert(r.ok === false && r.error.includes("less than the total"), JSON.stringify(r));
});
await check("a price sent by the browser is ignored", async () => {
  const r = await sell(priya, [
    { productId: MILK, quantity: 1, discountAmount: 0, unitPrice: 0.01 },
  ]);
  assert(r.ok === true && r.total === 1.16, JSON.stringify(r));
});

console.log("\nReceipts");
await check("receipt shows items, totals, payment and the shop footer", async () => {
  const text = visibleText(await (await get(`/pos/receipts/${saleId}`, priya)).text());
  for (const s of [
    "Whole Milk 1L",
    "Mineral Water 500ml",
    "TOTAL",
    "$4.71",
    "Change",
    "$5.29",
    "Priya Shah",
    "Thank you for shopping local!",
  ]) {
    assert(text.includes(s), `missing "${s}"`);
  }
  assert(!/cost/i.test(text), "receipt mentions cost");
});
await check("receipt list shows the sale; ?print=1 page loads", async () => {
  const list = await (await get("/pos/receipts", priya)).text();
  assert(list.includes(saleId), "sale not in recent receipts");
  assert((await get(`/pos/receipts/${saleId}?print=1`, priya)).status === 200, "print view failed");
});

console.log("\nShift lifecycle");
await check("cashier without a shift is asked to open one and cannot sell", async () => {
  sam = (await login("cashier1.greenvalley@example.com", DEMO_PASSWORD)).cookie;
  const html = await (await get("/pos/checkout", sam)).text();
  assert(html.includes("Open your shift"), "no open-shift prompt");
  const r = await sell(sam, [{ productId: MILK, quantity: 1, discountAmount: 0 }]);
  assert(r.ok === false && r.error === "Open a shift before making sales", JSON.stringify(r));
});
await check("open a shift with a 100.00 float, then sell", async () => {
  const opened = await submitForm("/pos/shift", 'name="openingCash"', { openingCash: "100" }, sam);
  assert(opened.body.includes("Shift opened"), `status ${opened.status}`);
  const again = await submitForm(
    "/pos/checkout",
    'name="openingCash"',
    { openingCash: "5" },
    sam,
  ).catch(() => null);
  assert(!again || !again.body.includes("Shift opened"), "a second shift could be opened");
  const r = await sell(sam, [{ productId: MILK, quantity: 1, discountAmount: 0 }], {
    amountPaid: 2,
  });
  assert(r.ok === true, JSON.stringify(r));
});
await check("shift page expects float + cash sales; closing reports the difference", async () => {
  const text = visibleText(await (await get("/pos/shift", sam)).text());
  assert(text.includes("$101.16"), "expected cash should be 100.00 + 1.16");
  const closed = await submitForm(
    "/pos/shift",
    'name="countedCash"',
    { countedCash: "100.16", notes: "1.00 missing" },
    sam,
  );
  assert(
    closed.body.includes("Expected 101.16, counted 100.16") && closed.body.includes("1.00 short"),
    "close message",
  );
  const after = visibleText(await (await get("/pos/shift", sam)).text());
  assert(
    after.includes("No open shift") && after.includes("−$1.00"),
    "history should show the shortfall",
  );
});

console.log("\nWho may see what");
await check("a cashier cannot open another cashier's receipt (404)", async () => {
  const res = await get(`/pos/receipts/${saleId}`, sam);
  const html = await res.text();
  assert(res.status === 404 || html.includes("could not be found"), `status ${res.status}`);
  assert(
    !(await (await get("/pos/receipts", sam)).text()).includes(saleId),
    "listed for the wrong cashier",
  );
});
await check("a Shop Admin may sell without a shift and sees all receipts", async () => {
  const gina = (await login("owner.greenvalley@example.com", DEMO_PASSWORD)).cookie;
  const html = await (await get("/pos/checkout", gina)).text();
  assert(html.includes("No shift is open") && html.includes("Shop Admin"), "admin till view");
  const r = await sell(gina, [{ productId: MILK, quantity: 1, discountAmount: 1.1 }]); // 100% discount: no limit
  assert(r.ok === true && r.total === 0, JSON.stringify(r));
  assert(
    (await (await get("/pos/receipts", gina)).text()).includes(saleId),
    "admin cannot see cashier receipts",
  );
});
await check("the Super Admin cannot use the till", async () => {
  const admin = (await login("superadmin@example.com", DEMO_PASSWORD)).cookie;
  const res = await get("/pos/checkout", admin);
  assert(res.headers.get("location")?.includes("/unauthorized"), `status ${res.status}`);
});
await check("the sale shows up for the Shop Admin with its profit", async () => {
  const gina = (await login("owner.greenvalley@example.com", DEMO_PASSWORD)).cookie;
  const text = visibleText(await (await get(`/shop/sales/${saleId}`, gina)).text());
  assert(
    text.includes("Gross profit") && text.includes("Priya Shah"),
    "sale not visible in Shop Admin",
  );
});

finish();
