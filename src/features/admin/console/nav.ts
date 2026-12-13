/** The console's sections, shared by the shell and the search. */

export interface ConsoleAccess {
  translate: boolean;
  office: boolean;
}

export interface Entry {
  key: string;
  /** Without the language. */
  href: string;
  group: "home" | "translate" | "office" | "content";
  /** Office's part of the app serves it: reaching it is a page load. */
  office?: boolean;
  /** g then this key goes there. */
  chord?: string;
}

export const ENTRIES: Entry[] = [
  { key: "home", href: "/admin", group: "home", chord: "h" },
  { key: "users", href: "/admin/users", group: "translate", chord: "u" },
  { key: "payments", href: "/admin/revenue", group: "translate", chord: "p" },
  { key: "translations", href: "/admin/translations", group: "translate", chord: "t" },
  { key: "tiers", href: "/admin/tiers", group: "translate" },
  { key: "referrals", href: "/admin/referrals", group: "translate" },
  { key: "promoCodes", href: "/admin/promo-codes", group: "translate" },
  { key: "workspaces", href: "/admin/workspaces", group: "office", office: true, chord: "w" },
  { key: "platformBilling", href: "/admin/workspaces/billing", group: "office", office: true, chord: "b" },
  { key: "blog", href: "/admin/blog", group: "content" },
  { key: "passportTemplates", href: "/admin/passport-templates", group: "content" },
  { key: "languages", href: "/admin/languages", group: "content" },
];

export const GROUPS: { id: Entry["group"]; label: string }[] = [
  { id: "home", label: "" },
  { id: "translate", label: "groupTranslate" },
  { id: "office", label: "groupOffice" },
  { id: "content", label: "groupContent" },
];

export const visible = (entry: Entry, access: ConsoleAccess) =>
  entry.group === "home" ? access.translate || access.office : entry.group === "office" ? access.office : access.translate;

export function isCurrent(entry: Entry, path: string) {
  if (entry.key === "home") return path === "/admin";
  if (entry.key === "workspaces") return path === entry.href || (path.startsWith(`${entry.href}/`) && !path.startsWith("/admin/workspaces/billing"));
  return path === entry.href || path.startsWith(`${entry.href}/`);
}

