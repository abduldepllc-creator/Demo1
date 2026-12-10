// npm run smoke:admin   (needs the app running in mock mode: npm run dev)
//
// End-to-end check of the Super Admin area: every page loads, and the full
// shop lifecycle works through the real forms: create → owner signs in →
// suspend (owner blocked) → reactivate → change subscription → delete.
//
// Mock mode keeps changes in memory; restart `npm run dev` to reset the data.
// Usage: node scripts/smoke/admin.mjs [baseUrl]
import { assert, BASE, check, DEMO_PASSWORD, finish, get, login, submitForm } from "./http.mjs";

console.log(`\nSuper Admin smoke test against ${BASE}\n`);

const suffix = Date.now().toString(36);
const shop = {
  name: `Smoke Test Shop ${suffix}`,
  slug: `smoke-test-${suffix}`,
  ownerEmail: `owner-${suffix}@example.com`,
  ownerPassword: "SmokeTest123",
};

let admin;
let shopId;

console.log("Pages");
await check("super admin signs in", async () => {
  const r = await login("superadmin@example.com", DEMO_PASSWORD);
  assert(r.cookie, "no session cookie");
  admin = r.cookie;
});
for (const [path, text] of [
  ["/admin/dashboard", "Needs attention"],
  ["/admin/shops", "Green Valley Grocery"],
  ["/admin/shops/new", "Shop owner account"],
  ["/admin/subscriptions", "Monthly recurring revenue"],
  ["/admin/activity", "Shop created"],
  ["/admin/shops/20000000-0000-4000-8000-000000000001", "Gina Valley"],
]) {
  await check(`${path} loads`, async () => {
    const res = await get(path, admin);
    const html = await res.text();
    assert(res.status === 200, `status ${res.status}`);
    assert(html.includes(text), `missing "${text}"`);
  });
}
await check("unknown shop id → 404", async () => {
  const res = await get("/admin/shops/00000000-0000-4000-8000-000000000000", admin);
  const html = await res.text();
  assert(res.status === 404 || html.includes("could not be found"), `status ${res.status}`);
});

console.log("\nCreate shop");
const createFields = {
  name: shop.name,
  slug: shop.slug,
  email: "",
  phone: "",
  address: "",
  currency: "USD", // tampered: must be ignored, every shop uses PKR
  taxRate: "5",
  receiptPrefix: "SMK",
  planId: "10000000-0000-4000-8000-000000000001",
  trialDays: "14",
  ownerName: "Smoke Owner",
  ownerEmail: shop.ownerEmail,
  ownerPassword: shop.ownerPassword,
};
await check("invalid input shows field errors and keeps values", async () => {
  const r = await submitForm(
    "/admin/shops/new",
    'name="ownerPassword"',
    { ...createFields, slug: "Bad Slug!", ownerPassword: "short" },
    admin,
  );
  assert(r.status === 200, `status ${r.status} → ${r.location}`);
  assert(r.body.includes("Use lowercase letters"), "slug error missing");
  assert(r.body.includes("At least 8 characters"), "password error missing");
  assert(r.body.includes(shop.ownerEmail), "submitted email not kept");
});
await check("duplicate slug is rejected", async () => {
  const r = await submitForm(
    "/admin/shops/new",
    'name="ownerPassword"',
    { ...createFields, slug: "green-valley-grocery" },
    admin,
  );
  assert(r.body.includes("already taken"), `status ${r.status}, no duplicate error`);
});
await check("valid shop is created → redirected to its page", async () => {
  const r = await submitForm("/admin/shops/new", 'name="ownerPassword"', createFields, admin);
  const match = r.location?.match(/^\/admin\/shops\/([0-9a-f-]{36})\?created=1$/);
  assert(match, `redirected to ${r.location} (status ${r.status})`);
  shopId = match[1];
});
await check("shop page shows the shop, trial and owner", async () => {
  const html = await (await get(`/admin/shops/${shopId}`, admin)).text();
  assert(html.includes(shop.name), "name missing");
  assert(html.includes("Shop created"), "success message missing");
  assert(html.includes("Trial"), "trial status missing");
  assert(html.includes(shop.ownerEmail), "owner missing");
});
await check("new owner signs in with the chosen password → Shop Admin area", async () => {
  const r = await login(shop.ownerEmail, shop.ownerPassword);
  assert(r.location === "/shop/dashboard", `redirected to ${r.location}`);
  const html = await (await get("/shop/dashboard", r.cookie)).text();
  assert(html.includes(shop.name), "shop name not shown to owner");
});
await check("new owner cannot use the demo password", async () => {
  const r = await login(shop.ownerEmail, DEMO_PASSWORD);
  assert(!r.cookie, "signed in with demo password");
});

console.log("\nOwner password reset");
const RESET_FORM = 'name="ownerId"';
await check("a weak new password is refused", async () => {
  const r = await submitForm(`/admin/shops/${shopId}`, RESET_FORM, { password: "short" }, admin);
  assert(r.body.includes("At least 8 characters"), `status ${r.status}`);
  assert((await login(shop.ownerEmail, shop.ownerPassword)).cookie, "old password stopped working");
});
await check("another shop's owner cannot be targeted from this shop", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    RESET_FORM,
    { ownerId: "30000000-0000-4000-8000-000000000011", password: "Hijack12345" }, // Green Valley's owner
    admin,
  );
  assert(r.body.includes("Shop owner not found"), `status ${r.status}`);
  const gv = await login("owner.greenvalley@example.com", DEMO_PASSWORD);
  assert(gv.cookie, "Green Valley owner's password was changed");
});
await check("reset → new password works, old one is refused", async () => {
  const newPassword = "ResetSmoke456";
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    RESET_FORM,
    { password: newPassword },
    admin,
  );
  assert(r.body.includes("Password changed"), `status ${r.status}`);
  assert(!r.body.includes(newPassword), "the new password was sent back in the page");
  assert(!(await login(shop.ownerEmail, shop.ownerPassword)).cookie, "old password still works");
  const signedIn = await login(shop.ownerEmail, newPassword);
  assert(signedIn.location === "/shop/dashboard", `redirected to ${signedIn.location}`);
  shop.ownerPassword = newPassword; // later checks sign in as the owner
});

console.log("\nSuspend / reactivate");
await check("suspending requires a reason", async () => {
  const r = await submitForm(`/admin/shops/${shopId}`, 'name="reason"', { reason: "" }, admin);
  assert(r.body.includes("Give a reason"), `status ${r.status}`);
});
await check("suspend → owner is refused at sign-in", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    'name="reason"',
    { reason: "Smoke test" },
    admin,
  );
  assert(r.body.includes("Shop suspended"), `status ${r.status}, no confirmation`);
  const owner = await login(shop.ownerEmail, shop.ownerPassword);
  assert(!owner.cookie && owner.body.includes("suspended"), "owner could still sign in");
});
await check("reactivate → owner can sign in again", async () => {
  const r = await submitForm(`/admin/shops/${shopId}`, 'name="reason"', { reason: "" }, admin);
  assert(r.body.includes("Shop reactivated"), `status ${r.status}, no confirmation`);
  const owner = await login(shop.ownerEmail, shop.ownerPassword);
  assert(owner.location === "/shop/dashboard", `owner redirected to ${owner.location}`);
});

console.log("\nSubscription");
await check("update plan, status and period end", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    'name="periodEnd"',
    { planId: "10000000-0000-4000-8000-000000000002", status: "active", periodEnd: "2099-12-31" },
    admin,
  );
  assert(r.body.includes("Subscription updated"), `status ${r.status}, no confirmation`);
  const html = await (await get(`/admin/shops/${shopId}`, admin)).text();
  assert(html.includes("Pro"), "plan not changed");
  assert(html.includes("31 Dec 2099"), "period end not changed");
});
await check("period end before start is rejected", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    'name="periodEnd"',
    { planId: "10000000-0000-4000-8000-000000000002", status: "active", periodEnd: "2000-01-01" },
    admin,
  );
  assert(r.body.includes("must end after it started"), `status ${r.status}`);
});

console.log("\nSecurity");
await check("a Shop Admin cannot run Super Admin actions", async () => {
  const owner = await login("owner.greenvalley@example.com", DEMO_PASSWORD);
  assert(owner.cookie, "owner could not sign in");
  const page = `/admin/shops/${shopId}`;

  // 1. Posting the real suspend form to the admin page: the proxy blocks it.
  const direct = await submitForm(page, 'name="reason"', { reason: "hijack" }, admin, {
    postCookie: owner.cookie,
  });
  assert(
    direct.location === "/unauthorized?reason=role",
    `admin page: expected /unauthorized, got ${direct.status} → ${direct.location}`,
  );

  // 2. Posting it to a page the owner may open: Next.js refuses an action
  //    that page does not use (409). The action's own requireRole() check is
  //    covered by tests/unit/actions.test.ts.
  const elsewhere = await submitForm(page, 'name="reason"', { reason: "hijack" }, admin, {
    postTo: "/shop/dashboard",
    postCookie: owner.cookie,
  });
  assert(
    elsewhere.status === 409 || elsewhere.location === "/unauthorized?reason=role",
    `other page: got ${elsewhere.status} → ${elsewhere.location}`,
  );

  const html = await (await get(page, admin)).text();
  assert(html.includes("Suspend shop") && !html.includes("Reactivate shop"), "shop status changed");
});

console.log("\nActivity and delete");
await check("activity log records the lifecycle", async () => {
  const html = await (await get(`/admin/activity?shop=${shopId}`, admin)).text();
  for (const text of [
    "Shop created",
    "Shop suspended",
    "Shop reactivated",
    "Subscription updated",
  ]) {
    assert(html.includes(text), `missing "${text}"`);
  }
});
await check("delete with the wrong confirmation is refused", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    'name="confirmSlug"',
    { confirmSlug: "wrong" },
    admin,
  );
  assert(r.body.includes("exactly to confirm"), `status ${r.status} → ${r.location}`);
});
await check("delete with the slug → shop gone, owner cannot sign in", async () => {
  const r = await submitForm(
    `/admin/shops/${shopId}`,
    'name="confirmSlug"',
    { confirmSlug: shop.slug },
    admin,
  );
  assert(r.location === "/admin/shops?deleted=1", `redirected to ${r.location}`);
  const list = await (await get("/admin/shops", admin)).text();
  assert(!list.includes(shop.name), "shop still listed");
  const owner = await login(shop.ownerEmail, shop.ownerPassword);
  assert(!owner.cookie, "deleted owner could sign in");
  const activity = await (await get("/admin/activity", admin)).text();
  assert(activity.includes("Shop deleted"), "deletion not logged");
});

finish();
