// npm run smoke:auth   (needs the app running in mock mode: npm run dev)
//
// End-to-end check of login and route protection.
// Usage: node scripts/smoke/auth.mjs [baseUrl]   (default http://localhost:3000)
import { assert, BASE, check, DEMO_PASSWORD, finish, get, locationOf, login } from "./http.mjs";

console.log(`\nAuth smoke test against ${BASE}\n`);

console.log("Signed out");
await check("/ redirects to /login", async () => {
  const res = await get("/");
  assert(
    res.status === 307 && locationOf(res) === "/login",
    `got ${res.status} → ${locationOf(res)}`,
  );
});
await check("protected page redirects to /login with ?next=", async () => {
  const res = await get("/shop/dashboard");
  assert(locationOf(res) === "/login?next=%2Fshop%2Fdashboard", `got ${locationOf(res)}`);
});
await check("/login renders with demo accounts", async () => {
  const res = await get("/login");
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(html.includes("Demo mode"), "demo panel missing");
});
await check("forged cookie is ignored", async () => {
  const forged = Buffer.from(JSON.stringify({ sub: "x", role: "super_admin", exp: 9e9 })).toString(
    "base64url",
  );
  const res = await get("/admin/dashboard", `pos_session=${forged}.AAAA`);
  assert(locationOf(res)?.startsWith("/login"), `got ${locationOf(res)}`);
});

console.log("\nLogin form");
await check("wrong password shows an error and sets no cookie", async () => {
  const r = await login("owner.greenvalley@example.com", "wrong-password");
  assert(!r.cookie, "cookie was set");
  assert(r.body.includes("Invalid email or password"), `status ${r.status}, no error message`);
});
await check("suspended shop owner is refused", async () => {
  const r = await login("owner.sunsetbakery@example.com", DEMO_PASSWORD);
  assert(!r.cookie, "cookie was set");
  assert(r.body.includes("suspended"), "no suspension message");
});

const sessions = {};
for (const [email, home] of [
  ["superadmin@example.com", "/admin/dashboard"],
  ["owner.greenvalley@example.com", "/shop/dashboard"],
  ["cashier1.greenvalley@example.com", "/pos/checkout"],
]) {
  await check(`${email} → ${home}`, async () => {
    const r = await login(email, DEMO_PASSWORD);
    assert(r.cookie, `no session cookie (status ${r.status})`);
    assert(r.location === home, `redirected to ${r.location}`);
    sessions[home] = r.cookie;
    const page = await get(home, r.cookie);
    assert(page.status === 200, `home page status ${page.status}`);
  });
}
await check("?next= is honoured when allowed", async () => {
  const r = await login("owner.greenvalley@example.com", DEMO_PASSWORD, "/pos/checkout");
  assert(r.location === "/pos/checkout", `redirected to ${r.location}`);
});
await check("?next= is ignored when not allowed (cashier → /shop)", async () => {
  const r = await login("cashier1.greenvalley@example.com", DEMO_PASSWORD, "/shop/dashboard");
  assert(r.location === "/pos/checkout", `redirected to ${r.location}`);
});
await check("?next= cannot redirect off-site", async () => {
  const r = await login("superadmin@example.com", DEMO_PASSWORD, "//evil.example");
  assert(r.location === "/admin/dashboard", `redirected to ${r.location}`);
});

console.log("\nRole areas");
const label = {
  "/admin/dashboard": "super admin",
  "/shop/dashboard": "shop admin",
  "/pos/checkout": "cashier",
};
for (const [as, target] of [
  ["/pos/checkout", "/admin/dashboard"],
  ["/pos/checkout", "/shop/dashboard"],
  ["/shop/dashboard", "/admin/dashboard"],
  ["/admin/dashboard", "/shop/dashboard"],
  ["/admin/dashboard", "/pos/checkout"],
]) {
  await check(`${label[as]} is blocked from ${target}`, async () => {
    const res = await get(target, sessions[as]);
    assert(
      locationOf(res) === "/unauthorized?reason=role",
      `got ${res.status} → ${locationOf(res)}`,
    );
  });
}
await check("shop admin may open the POS", async () => {
  const res = await get("/pos/checkout", sessions["/shop/dashboard"]);
  assert(res.status === 200, `status ${res.status}`);
});
await check("signed-in user visiting /login goes to their home", async () => {
  const res = await get("/login", sessions["/pos/checkout"]);
  assert(locationOf(res) === "/pos/checkout", `got ${locationOf(res)}`);
});
await check("page shows the signed-in user's name and shop", async () => {
  const res = await get("/shop/dashboard", sessions["/shop/dashboard"]);
  const html = await res.text();
  assert(
    html.includes("Gina Valley") && html.includes("Green Valley Grocery"),
    "user/shop not rendered",
  );
});

finish();
