// Shared helpers for the end-to-end smoke tests in this folder.
//
// They drive the RUNNING app over plain HTTP, like a browser with JavaScript
// turned off: Server Action forms work without JS (progressive enhancement),
// so a test can submit the real forms, follow redirects and keep cookies.

export const BASE = process.argv[2] ?? "http://localhost:3000";
export const DEMO_PASSWORD = "Password123!";

let passed = 0;
const failures = [];

export async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${error.message}`);
  }
}

export function finish() {
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(failures.length ? 1 : 0);
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** GET without following redirects. */
export async function get(path, cookie) {
  return fetch(new URL(path, BASE), { redirect: "manual", headers: cookie ? { cookie } : {} });
}

export function locationOf(res) {
  const loc = res.headers.get("location");
  if (!loc) return null;
  const url = new URL(loc, BASE);
  return url.pathname + url.search;
}

const decode = (s) =>
  s
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/**
 * Submit one <form> found on `path` (the LAST form whose HTML contains
 * `marker`, or for which `marker(formHtml)` returns true: content behind <Suspense> streams in after its fallback, so the
 * last match is the real form the browser ends up showing), with its hidden fields plus `fields`. Returns status, redirect
 * location, cookies set and the response body.
 *
 * options.postTo / options.postCookie: send the form to another URL and/or as
 * another user (to test that Server Actions re-check permissions).
 */
export async function submitForm(path, marker, fields, cookie, options = {}) {
  const page = await get(path, cookie);
  const html = await page.text();
  const formHtml = [...html.matchAll(/<form[\s\S]*?<\/form>/g)]
    .map((m) => m[0])
    .findLast((f) => (typeof marker === "function" ? marker(f) : f.includes(marker)));
  if (!formHtml) throw new Error(`No matching form on ${path} (status ${page.status})`);

  const body = new FormData();
  for (const match of formHtml.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
    const name = match[0].match(/name="([^"]*)"/)?.[1];
    const value = match[0].match(/value="([^"]*)"/)?.[1] ?? "";
    if (name && !(decode(name) in fields)) body.append(decode(name), decode(value));
  }
  for (const [name, value] of Object.entries(fields)) body.append(name, value);

  const postCookie = options.postCookie ?? cookie;
  const res = await fetch(new URL(options.postTo ?? path, BASE), {
    method: "POST",
    body,
    redirect: "manual",
    // Browsers send Origin on form posts; Next.js checks it (CSRF protection).
    headers: { origin: new URL(BASE).origin, ...(postCookie ? { cookie: postCookie } : {}) },
  });
  const sessionCookie = res.headers.getSetCookie().find((c) => c.startsWith("pos_session="));
  return {
    status: res.status,
    location: locationOf(res),
    cookie: sessionCookie ? sessionCookie.split(";")[0] : null,
    body: res.status === 200 ? await res.text() : "",
  };
}

/** Sign in through the real login form. */
export async function login(email, password, next) {
  const path = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  return submitForm(path, 'name="password"', { email, password });
}

/**
 * Call a Server Action the way a Client Component does (POST + Next-Action
 * header + JSON arguments), for actions that are not plain <form>s.
 *
 * The action id is looked up by export name in the page's action manifest,
 * which Next.js writes to .next/dev/server (next dev) or .next/server
 * (next start). This relies on Next.js internals and may need updating after
 * a Next.js upgrade. Load the page once first so it is compiled.
 *
 * When testing `next start` while a `next dev` also runs in this folder, set
 * SMOKE_NEXT=start so the production manifest is used, not the dev one.
 *
 * Returns the action's return value, or { redirect } if it redirected.
 */
export async function callAction(pagePath, appDir, exportName, args, cookie) {
  const { readFileSync, existsSync } = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")),
    "../..",
  );
  const dirs = process.env.SMOKE_NEXT === "start" ? ["server"] : ["dev/server", "server"];
  const candidates = dirs.map((dir) =>
    path.join(root, ".next", dir, "app", appDir, "page", "server-reference-manifest.json"),
  );
  const file = candidates.find((f) => existsSync(f));
  if (!file) throw new Error(`No action manifest for ${appDir}; load ${pagePath} first`);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  const id = Object.entries(manifest.node ?? {}).find(
    ([, v]) => v.exportedName === exportName,
  )?.[0];
  if (!id) throw new Error(`Action ${exportName} not found in ${file}`);

  const res = await fetch(new URL(pagePath, BASE), {
    method: "POST",
    redirect: "manual",
    headers: {
      "Next-Action": id,
      "Content-Type": "text/plain;charset=UTF-8",
      Accept: "text/x-component",
      origin: new URL(BASE).origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(args),
  });
  const redirect = res.headers.get("x-action-redirect") ?? locationOf(res);
  if (redirect) return { redirect: redirect.split(";")[0] };
  const text = await res.text();
  // The return value is one line of the RSC payload: `<n>:{...}`.
  const line = text.split("\n").find((l) => /^\d+:\{"ok":/.test(l));
  if (!line) throw new Error(`No action result (status ${res.status}): ${text.slice(0, 200)}`);
  return JSON.parse(line.slice(line.indexOf(":") + 1));
}
