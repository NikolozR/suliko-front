#!/usr/bin/env node
// Walks every seam of the Office <-> suliko.ge sign-in that can be reached without a password,
// against a live deployment, and says which one is broken. Read-only: it signs nobody in, sends
// junk codes (which the servers refuse) and changes nothing.
//
//   node scripts/sso-canary.mjs                       # production
//   SITE=https://staging.example OFFICE=... node scripts/sso-canary.mjs
//
// Exit code 1 when any check fails. A failing check names the file or setting to look at.

const SITE = (process.env.SITE ?? "https://suliko.ge").replace(/\/$/, "");
const API = (process.env.SULIKO_API ?? "https://content.api24.ge").replace(/\/$/, "");
// Every address an Office may start sign-in from, and the callback suliko.ge must accept for it.
const OFFICES = (process.env.OFFICES ??
  "https://www.suliko.ge/app,https://office.suliko.ge,https://app.suliko.ge")
  .split(",").map((s) => s.trim().replace(/\/$/, ""));
const ALLOWED_CALLBACKS = new Set([
  "https://app.suliko.ge/api/auth/sso/callback",
  "https://office.suliko.ge/api/auth/sso/callback",
  "https://suliko.ge/app/api/auth/sso/callback",
  "https://www.suliko.ge/app/api/auth/sso/callback",
]);

const results = [];
function record(name, ok, detail = "", hint = "") {
  results.push({ name, ok, detail, hint });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  (${detail})` : ""}${!ok && hint ? `\n       -> ${hint}` : ""}`);
}

async function get(url, init = {}) {
  return fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20000), ...init });
}

/** Follows redirects (up to `max`), returning the last response and the chain of addresses visited. */
async function follow(url, max = 4, init = {}) {
  const chain = [url];
  let res = await get(url, init);
  while (res.status >= 300 && res.status < 400 && chain.length <= max) {
    const next = new URL(res.headers.get("location"), chain[chain.length - 1]).toString();
    chain.push(next);
    res = await get(next, init);
  }
  return { res, chain };
}

// 1. Starting from each Office address: where does it send the browser, and with what?
for (const office of OFFICES) {
  const label = `start ${office}`;
  try {
    let res = await get(`${office}/api/auth/sso/start?locale=ka`);
    let hops = 0;
    // The start route may hop once to the callback's own host; follow redirects that stay on the start path.
    while (res.status >= 300 && res.status < 400 && hops < 2) {
      const loc = new URL(res.headers.get("location"), office);
      if (!loc.pathname.endsWith("/api/auth/sso/start")) break;
      res = await get(loc.toString());
      hops++;
    }
    if (!(res.status >= 300 && res.status < 400)) { record(label, false, `status ${res.status}`, "SULIKO_SSO_ENABLED may be off, or the route is not deployed"); continue; }
    const loc = new URL(res.headers.get("location"));
    if (loc.pathname.endsWith("/login")) { record(label, false, `sent to ${loc.pathname}`, "SULIKO_SSO_ENABLED is not \"true\" on that Office"); continue; }
    const p = loc.searchParams;
    const problems = [];
    if (!loc.pathname.endsWith("/sso/office")) problems.push(`gateway path ${loc.pathname}`);
    if (!ALLOWED_CALLBACKS.has(p.get("redirect_uri") ?? "")) problems.push(`redirect_uri ${p.get("redirect_uri")} is not on suliko.ge's list`);
    if (!/^[A-Za-z0-9_-]{43}$/.test(p.get("code_challenge") ?? "")) problems.push("code_challenge is not 43 base64url characters");
    if (p.get("code_challenge_method") !== "S256") problems.push("method is not S256");
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(p.get("state") ?? "")) problems.push("state missing or odd");
    const cookie = (res.headers.getSetCookie?.() ?? []).find((c) => c.startsWith("suliko_sso="));
    if (!cookie) problems.push("no suliko_sso cookie");
    else {
      if (!/httponly/i.test(cookie)) problems.push("cookie is not HttpOnly");
      if (!/secure/i.test(cookie)) problems.push("cookie is not Secure");
      if (!/samesite=lax/i.test(cookie)) problems.push("cookie is not SameSite=Lax");
    }
    record(label, problems.length === 0, problems.length ? problems.join("; ") : `-> ${loc.origin}${loc.pathname}, callback ${p.get("redirect_uri")}`,
      "Office's APP_URL / BASE_PATH, or suliko.ge's Office:SsoRedirectUris");
  } catch (e) { record(label, false, e.message, "the address did not answer"); }
}

// 2. The gateway page itself, reached the way Office sends people: the query must survive any redirect
//    on the way (suliko.ge -> www.suliko.ge), or the gateway opens without its parameters.
try {
  const probe = `${SITE}/ka/sso/office?redirect_uri=${encodeURIComponent([...ALLOWED_CALLBACKS][0])}&state=canary&code_challenge=${"A".repeat(43)}&code_challenge_method=S256`;
  const { res, chain } = await follow(probe);
  const last = new URL(chain[chain.length - 1]);
  const keeps = last.searchParams.get("state") === "canary" && last.searchParams.get("code_challenge") === "A".repeat(43);
  record("gateway page opens with its parameters", res.status === 200 && keeps,
    `status ${res.status}, ${chain.length - 1} redirect(s), parameters ${keeps ? "kept" : "LOST"}`,
    "suliko-front route /[locale]/sso/office, or a redirect that drops the query string");
} catch (e) { record("gateway page opens with its parameters", false, e.message); }

// 3. suliko.ge's code endpoint exists and wants a signed-in user (401, not 404/500).
const body = JSON.stringify({ redirectUri: [...ALLOWED_CALLBACKS][0], codeChallenge: "A".repeat(43), codeChallengeMethod: "S256" });
try {
  const res = await get(`${API}/api/office/sso/code`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  record("code endpoint wants a sign-in", res.status === 401, `status ${res.status}`, "OfficeSsoController not deployed, or authentication changed");
} catch (e) { record("code endpoint wants a sign-in", false, e.message); }

// 4. The redeem endpoint is guarded by the Office key, and the key is configured (404 means it is not).
const redeemBody = JSON.stringify({ code: "canary", codeVerifier: "v".repeat(43), redirectUri: [...ALLOWED_CALLBACKS][0] });
for (const [label, headers] of [["without a key", {}], ["with a wrong key", { "X-Office-Key": "canary-not-the-key" }]]) {
  try {
    const res = await get(`${API}/api/office/sso/redeem`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: redeemBody });
    record(`redeem refuses ${label}`, res.status === 401, `status ${res.status}`,
      res.status === 404 ? "Office:ApiKey is not set in the server's appsettings.json: Office cannot redeem any code" : "OfficeApiKeyFilter");
  } catch (e) { record(`redeem refuses ${label}`, false, e.message); }
}

// 5. A callback nobody started: back to the login page with a reason, never an error page or a loop.
//    Older Office addresses forward to the current one on the way.
for (const office of OFFICES) {
  const label = `callback without a cookie ${office}`;
  try {
    const { res, chain } = await follow(`${office}/api/auth/sso/callback?code=canary&state=canary`);
    const end = new URL(chain[chain.length - 1]);
    // Ends on the login page, showing the reason, with no further hop to suliko.ge (that would be a loop).
    const ok = res.status === 200 && /\/login$/.test(end.pathname) && end.searchParams.get("sso") === "expired";
    record(label, ok, `status ${res.status}, ${chain.length - 1} redirect(s) -> ${end.pathname}${end.search}`,
      "callback route, or the proxy in front of it");
  } catch (e) { record(label, false, e.message); }
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
