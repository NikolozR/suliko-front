// Keeps the error catalogue (src/office/shared/auth/error-catalogue.ts) and the ka/en
// message files in step. Run: npm run check:auth-errors (Node 22.18+ / 24).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const { AUTH_ERRORS } = await import(pathToFileURL(resolve(root, "src/office/shared/auth/error-catalogue.ts")).href);
const messages = Object.fromEntries(
  ["en", "ka"].map((l) => [l, JSON.parse(readFileSync(resolve(root, `src/office/messages/${l}.json`), "utf8")).auth.errors]),
);

const problems = [];
const ACTIONS = new Set(["fix", "retry", "wait", "new-link", "contact", "choose"]);
const SEVERITIES = new Set(["error", "warning", "info"]);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

const keys = Object.keys(AUTH_ERRORS);
const codes = new Set();
for (const key of keys) {
  const e = AUTH_ERRORS[key];
  if (!/^[a-z]+(_[a-z]+)*$/.test(e.code)) problems.push(`${key}: code "${e.code}" is not snake_case`);
  if (codes.has(e.code)) problems.push(`${key}: code "${e.code}" is used twice`);
  codes.add(e.code);
  if (!ACTIONS.has(e.action)) problems.push(`${key}: unknown action "${e.action}"`);
  if (!SEVERITIES.has(e.severity)) problems.push(`${key}: unknown severity "${e.severity}"`);
  for (const l of ["en", "ka"]) {
    const text = messages[l][key];
    if (typeof text !== "string" || !text.trim()) problems.push(`${key}: no ${l} text`);
    else if (/[—]/.test(text)) problems.push(`${key}: ${l} text has an em dash`);
  }
  if (messages.en[key] && messages.ka[key] && placeholders(messages.en[key]) !== placeholders(messages.ka[key]))
    problems.push(`${key}: ka and en placeholders differ`);
}
for (const l of ["en", "ka"])
  for (const key of Object.keys(messages[l]))
    if (!AUTH_ERRORS[key]) problems.push(`auth.errors.${key} (${l}) has no catalogue row`);

if (problems.length) {
  console.error(`auth error catalogue: ${problems.length} problem(s)\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log(`auth error catalogue: ${keys.length} messages, ka and en complete.`);
