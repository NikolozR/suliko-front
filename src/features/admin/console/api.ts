import { fetchWithAuth } from "@/features/adminPayments/services/adminPaymentsService";

/** The admin console's reads (GET /api/admin/... on suliko.ge's API, admin only). */

export type Period = "24h" | "7d" | "30d";
export const PERIODS: { id: Period; label: string; name: string }[] = [
  { id: "24h", label: "24 hours", name: "24 hours" },
  { id: "7d", label: "7 days", name: "7 days" },
  { id: "30d", label: "30 days", name: "30 days" },
];

export type MetricKey = "revenue" | "payers" | "signups" | "pages" | "success" | "active";

export interface Metric {
  /** Null when there is nothing to divide (a success rate with no translations). */
  current: number | null;
  previous: number | null;
  series: (number | null)[];
  previousSeries: (number | null)[];
}

export interface Summary {
  period: Period;
  from: string;
  /** Start of each bucket, UTC: hours for 24h, days otherwise. */
  buckets: string[];
  metrics: Record<MetricKey, Metric>;
  otherRevenue: { currency: string; current: number; previous: number }[];
  generatedAtUtc: string;
}

export interface CountedText {
  text: string;
  count: number;
}

export interface JobRow {
  jobId: string;
  userId: string;
  userName: string | null;
  fileName: string | null;
  fileType: string;
  fileSizeKB: number;
  /** Processing, Completed or Failed. */
  status: string;
  stage: string | null;
  progress: number;
  createdAt: string;
  completedAt: string | null;
  error: string | null;
}

export interface Attention {
  declinedPayments: number;
  declineReasons: CountedText[];
  failedTranslations: number;
  failureMessages: CountedText[];
  stuckTranslations: JobRow[];
  payingUsersWithoutPages: number;
  generatedAtUtc: string;
}

export interface UserRow {
  id: string;
  userName: string;
  email: string | null;
  phoneNumber: string | null;
  firstName: string | null;
  lastName: string | null;
  /** Google, Facebook or Phone. */
  signIn: string;
  tier: string;
  roleName: string;
  /** Pages left. */
  balance: number;
  paidGel: number;
  createdAt: string;
  lastActivityAt: string | null;
  referralCode: string | null;
  isInternal: boolean;
}

export type UserFilter = "all" | "paying" | "active" | "new" | "empty" | "google";
export type UserSort = "created" | "name" | "balance" | "paid" | "lastActivity";

export interface UsersPage {
  items: UserRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Partial<Record<UserFilter, number>>;
}

export interface Payment {
  orderId: string;
  createdAt: string;
  completedAt: string | null;
  amount: number;
  currency: string;
  /** succeeded, failed, created, pending, refunded, unknown. */
  status: string;
  provider: string;
  description: string | null;
  pages: number | null;
  /** The bank's words for a failed payment. */
  reason?: string | null;
  userId?: string | null;
  userName?: string;
  email?: string | null;
}

export interface UserOverview {
  user: UserRow;
  balanceExpiresAt: string | null;
  referredBy: { id: string; name: string } | null;
  invited: number;
  translations: number;
  pagesTranslated: number;
  payments: Payment[];
  history: { at: string; pages: number; success: boolean; kind: string }[];
  jobs: JobRow[];
}

export interface JobsPage {
  items: JobRow[];
  total: number;
  page: number;
  pageSize: number;
  byStatus: Record<string, number>;
}

export interface SearchResult {
  users: UserRow[];
  payments: Payment[];
}

export interface PaymentsPage {
  items: Payment[];
  total: number;
  page: number;
  pageSize: number;
}

/** A failed read, worded for the person looking at the console. */
export class AdminReadError extends Error {
  constructor(public status: number, what: string) {
    super(
      status === 403
        ? "Your account is not an admin on suliko.ge's API."
        : status === 404
          ? `Not found: ${what}. The API may not have this screen yet.`
          : `Could not load ${what} (${status}).`,
    );
  }
}

async function get<T>(path: string, what: string): Promise<T> {
  const response = await fetchWithAuth(path);
  if (!response.ok) throw new AdminReadError(response.status, what);
  return (await response.json()) as T;
}

const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  return query.toString();
};

export const adminApi = {
  summary: (period: Period, includeInternal: boolean) =>
    get<Summary>(`/admin/summary?${qs({ period, includeInternal })}`, "the figures"),
  attention: (includeInternal: boolean) =>
    get<Attention>(`/admin/attention?${qs({ includeInternal })}`, "what needs attention"),
  users: (p: { q?: string; filter?: UserFilter; sort?: UserSort; dir?: "asc" | "desc"; page?: number; pageSize?: number; includeInternal: boolean }) =>
    get<UsersPage>(`/admin/users?${qs(p)}`, "users"),
  overview: (id: string) => get<UserOverview>(`/admin/users/${encodeURIComponent(id)}/overview`, "this user"),
  translations: (p: { status?: string; page?: number; pageSize?: number; includeInternal: boolean }) =>
    get<JobsPage>(`/admin/translations?${qs(p)}`, "translations"),
  search: (q: string) => get<SearchResult>(`/admin/search?${qs({ q })}`, "search results"),
  /** The existing payments list (Statistics/admin/payments). */
  payments: (p: { status?: string; page?: number; pageSize?: number; includeInternal: boolean }) =>
    get<PaymentsPage>(`/Statistics/admin/payments?${qs(p)}`, "payments"),
};

/** The console's cache keys, so a change can drop what it made stale. */
export const keys = {
  summary: (period: Period, internal: boolean) => `summary:${period}:${internal}`,
  attention: (internal: boolean) => `attention:${internal}`,
  users: (p: object) => `users:${JSON.stringify(p)}`,
  overview: (id: string) => `overview:${id}`,
  translations: (p: object) => `translations:${JSON.stringify(p)}`,
  payments: (p: object) => `payments:${JSON.stringify(p)}`,
};
