// DRY RUN ONLY. Reads, never writes or deletes anything.
//
// Lists, for the move to one Suliko with tiers:
//   1. every business workspace and the data that would be deleted if it is
//      downgraded (the plan is: downgrade all of them);
//   2. every business-system account, matched to a suliko.ge account by email
//      or phone (kept) or unmatched (to be deleted).
// A person must approve this list before anything is deleted.
//
// Usage (Node 22+):
//   SULIKO_ADMIN_TOKEN=<suliko.ge admin bearer token> \
//   OFFICE_API_BASE_URL=https://<business api origin> \
//   OFFICE_SESSION_TOKEN=<a superadmin session token> \
//   [BFF_SHARED_SECRET=<gateway secret, if the API needs it>] \
//   node scripts/office-merge-dry-run.mjs [outDir]
//
// Writes <outDir>/office-merge-dry-run.json and .md (default: ./dry-run-report).
// Only GET requests are made; there is no delete code in this file.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const need = (name) => {
  const v = process.env[name];
  if (!v) { console.error(`Missing ${name}`); process.exit(1); }
  return v;
};
const SULIKO_API = (process.env.SULIKO_API_BASE_URL ?? "https://content.api24.ge/api").replace(/\/$/, "");
const SULIKO_TOKEN = need("SULIKO_ADMIN_TOKEN");
const OFFICE_API = need("OFFICE_API_BASE_URL").replace(/\/$/, "");
const OFFICE_TOKEN = need("OFFICE_SESSION_TOKEN");
const outDir = resolve(process.argv[2] ?? "dry-run-report");

async function get(url, headers) {
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.json();
}
const suliko = (path) => get(`${SULIKO_API}${path}`, { Authorization: `Bearer ${SULIKO_TOKEN}` });
const office = (path) =>
  get(`${OFFICE_API}${path}`, {
    Authorization: `Bearer ${OFFICE_TOKEN}`,
    ...(process.env.BFF_SHARED_SECRET ? { "X-Suliko-Gateway": process.env.BFF_SHARED_SECRET } : {}),
  });

const normEmail = (v) => (v ?? "").trim().toLowerCase();
// Georgian numbers: compare the last 9 digits so +995 / 0 / spaces do not matter.
const normPhone = (v) => {
  const d = (v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
};

// 1. suliko.ge accounts
const raw = await suliko("/User");
const sulikoUsers = Array.isArray(raw) ? raw : (raw?.items ?? []);
const byEmail = new Map();
const byPhone = new Map();
for (const u of sulikoUsers) {
  if (normEmail(u.email)) byEmail.set(normEmail(u.email), u);
  const p = normPhone(u.phoneNUmber ?? u.phoneNumber);
  if (p) byPhone.set(p, u);
}

// 2. every workspace, with its people
const tenants = [];
for (let offset = 0; ; offset += 100) {
  const page = await office(`/api/v1/platform/tenants?limit=100&offset=${offset}`);
  tenants.push(...page.items);
  if (tenants.length >= page.total || page.items.length === 0) break;
}

const workspaces = [];
const accounts = [];
for (const t of tenants) {
  const d = await office(`/api/v1/platform/tenants/${t.id}`);
  workspaces.push({
    id: t.id, slug: t.slug, name: t.display_name, plan: t.plan, status: t.status,
    users: d.users.length, orders: d.figures.orders, documents: d.figures.documents,
    pages: d.figures.pages, files: d.storage.files, bytes: d.storage.bytes,
    lastOrder: d.figures.last_order,
    // Everything below is removed by a downgrade to a tier without the business system.
    hasDataToDelete: d.figures.orders > 0 || d.storage.files > 0 || d.users.length > 0,
  });
  for (const u of d.users) {
    const match = byEmail.get(normEmail(u.email)) ?? byPhone.get(normPhone(u.username));
    accounts.push({
      workspaceId: t.id, workspace: t.slug, officeUserId: u.id, username: u.username, email: u.email,
      name: u.full_name, role: u.role, active: u.is_active,
      matchedBy: match ? (byEmail.get(normEmail(u.email)) === match ? "email" : "phone") : null,
      sulikoUserId: match?.id ?? null,
      action: match ? "keep (merge into suliko.ge account)" : "DELETE (no suliko.ge match)",
    });
  }
}
const superusers = await office("/api/v1/platform/superusers");

const matched = accounts.filter((a) => a.sulikoUserId);
const unmatched = accounts.filter((a) => !a.sulikoUserId);
const summary = {
  generatedAt: new Date().toISOString(),
  sulikoUsers: sulikoUsers.length,
  workspaces: workspaces.length,
  workspacesWithData: workspaces.filter((w) => w.hasDataToDelete).length,
  totalOrders: workspaces.reduce((n, w) => n + w.orders, 0),
  totalFiles: workspaces.reduce((n, w) => n + w.files, 0),
  accounts: accounts.length, matched: matched.length, unmatched: unmatched.length,
  superusers: superusers.length,
  superusersMatchedByAdminFlag: "check by hand: needs the admin flag per suliko.ge user",
};

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "office-merge-dry-run.json"), JSON.stringify({ summary, workspaces, accounts, superusers }, null, 2));

const esc = (v) => String(v ?? "").replaceAll("|", "\\|");
const md = [
  "# Dry run: downgrade all business workspaces, merge accounts", "",
  "Nothing was changed. Approve this list before any deletion.", "",
  "## Summary", "", ...Object.entries(summary).map(([k, v]) => `- ${k}: ${v}`), "",
  "## Workspaces (data deleted on downgrade)", "",
  "| id | slug | name | plan | status | people | orders | documents | files | MB | last order |", "|---|---|---|---|---|---|---|---|---|---|---|",
  ...workspaces.map((w) => `| ${w.id} | ${esc(w.slug)} | ${esc(w.name)} | ${w.plan} | ${w.status} | ${w.users} | ${w.orders} | ${w.documents} | ${w.files} | ${(w.bytes / 1048576).toFixed(1)} | ${w.lastOrder ?? ""} |`), "",
  "## Accounts to DELETE (no suliko.ge match)", "",
  "| workspace | name | username | email | role |", "|---|---|---|---|---|",
  ...unmatched.map((a) => `| ${esc(a.workspace)} | ${esc(a.name)} | ${esc(a.username)} | ${esc(a.email)} | ${a.role} |`), "",
  "## Accounts matched to suliko.ge (kept)", "",
  "| workspace | name | email | matched by | suliko.ge id |", "|---|---|---|---|---|",
  ...matched.map((a) => `| ${esc(a.workspace)} | ${esc(a.name)} | ${esc(a.email)} | ${a.matchedBy} | ${a.sulikoUserId} |`), "",
  "## Superadmins in the business system", "",
  "| login | name | signs in with suliko.ge | active |", "|---|---|---|---|",
  ...superusers.map((s) => `| ${esc(s.login)} | ${esc(s.full_name)} | ${s.signs_in_with_suliko} | ${s.is_active} |`), "",
];
writeFileSync(resolve(outDir, "office-merge-dry-run.md"), md.join("\n"));
console.log(JSON.stringify(summary, null, 2));
console.log(`Report written to ${outDir}`);
