/** How the console writes numbers, money and times. Admin copy is English, as before. */

export const nf = (n: number | null | undefined) =>
  n === null || n === undefined ? "–" : Math.round(n).toLocaleString("en-US");

const SIGN: Record<string, string> = { GEL: "₾", EUR: "€", USD: "$" };

export const money = (n: number | null | undefined, currency = "GEL") =>
  n === null || n === undefined
    ? "–"
    : `${(Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${SIGN[currency] ?? currency}`;

export const pct = (n: number | null | undefined) => (n === null || n === undefined ? "–" : `${n.toFixed(1)}%`);

export const day = (iso: string | number) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export const dateTime = (iso: string | number) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const hour = (iso: string | number) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** "just now", "12 min ago", "5 h ago", "3 d ago", else the date. */
export function ago(iso: string | number | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const s = (now - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return day(iso);
}

export const fullName = (u: { firstName?: string | null; lastName?: string | null; userName?: string | null }) =>
  [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.userName || "No name";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

const TIER_LABELS: Record<string, string> = {
  payg: "Pay as you go",
  free: "Pay as you go",
  starter20: "Starter 20",
  starter50: "Starter 50",
  freelancer: "Freelancer",
  bureau: "Bureau",
};
export const tierLabel = (tier: string | null | undefined) => TIER_LABELS[tier ?? "payg"] ?? tier ?? "Pay as you go";

export type Tone = "ok" | "bad" | "warn" | "info" | "plain";

const STATUS: Record<string, [string, Tone]> = {
  succeeded: ["Paid", "ok"],
  failed: ["Declined", "bad"],
  created: ["Started", "warn"],
  pending: ["Pending", "warn"],
  refunded: ["Refunded", "plain"],
  unknown: ["Unknown", "plain"],
  trial: ["Trial", "info"],
  active: ["Active", "ok"],
  suspended: ["Suspended", "bad"],
  open: ["Open", "warn"],
  sent: ["Sent, unpaid", "warn"],
  paid: ["Paid", "ok"],
  waived: ["Waived", "plain"],
};

/** A translation job's status (Processing, Completed, Failed) as a word and a tone. */
const JOB: Record<string, [string, Tone]> = {
  Completed: ["Done", "ok"],
  Failed: ["Failed", "bad"],
  Processing: ["Running", "info"],
};
export const jobStatus = (value: string | null | undefined): [string, Tone] =>
  JOB[value ?? ""] ?? [value ?? "Unknown", "plain"];

/** A payment, bureau or invoice status as a word and a tone. */
export const status = (value: string | null | undefined): [string, Tone] =>
  STATUS[(value ?? "unknown").toLowerCase()] ?? [value ?? "Unknown", "plain"];

/** Change against the period before: "↑ 12%", or points for a rate. */
export function delta(current: number | null, previous: number | null, points = false): { text: string; tone: "up" | "down" | "same" } {
  if (current === null || previous === null) return { text: "–", tone: "same" };
  if (points) {
    const d = current - previous;
    return { text: `${d >= 0 ? "↑" : "↓"} ${Math.abs(d).toFixed(1)} pt`, tone: d > 0.05 ? "up" : d < -0.05 ? "down" : "same" };
  }
  if (previous === 0) return current > 0 ? { text: "new", tone: "up" } : { text: "0%", tone: "same" };
  const d = ((current - previous) / previous) * 100;
  return { text: `${d >= 0 ? "↑" : "↓"} ${Math.abs(d).toFixed(0)}%`, tone: d > 0.5 ? "up" : d < -0.5 ? "down" : "same" };
}

/** Quote a CSV cell. */
export const csv = (rows: (string | number | null | undefined)[][]) =>
  rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
