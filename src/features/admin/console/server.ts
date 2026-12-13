import "server-only";

import { cookies } from "next/headers";

import { getPlatformBilling, getPlatformTotals, listDeletionRequests, listTenants } from "@office/features/platform/api";
import { tolerate } from "@office/shared/lib/tolerate";
import { API_BASE_URL } from "@/shared/constants/api";

import { INTERNAL_COOKIE } from "./constants";

/** Whether this admin counts team and test accounts in (the console's switch, or the old ?internal=show). */
export async function consoleInternal(query?: Record<string, string | string[] | undefined>): Promise<boolean> {
  if (query?.internal === "show") return true;
  return (await cookies()).get(INTERNAL_COOKIE)?.value === "1";
}

/**
 * A console read on the server, for a page's first paint. Null when the API
 * does not answer in time or at all: the page then reads it from the browser.
 */
export async function serverAdminGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

/** What the home page shows about Suliko Office: its figures and what needs a superuser. */
export interface OfficeHome {
  totals: { tenants: number; active: number; suspended: number; users: number; orders: number; revenue: string } | null;
  deletions: { id: number; name: string; requestedAt: string; organisations: string[] }[];
  /** Accounts whose month's orders are used up: new orders are refused. */
  blocked: { id: number; name: string; orders: number; included: number }[];
  /** Last month's invoices sent and not paid. */
  unpaid: { id: number; name: string; total: string; period: string }[];
  trials: number;
  busiest: { id: number; name: string; orders: number; status: string }[];
}

const previousPeriod = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export async function officeHome(): Promise<OfficeHome> {
  const [totals, deletions, billing, tenants] = await Promise.all([
    tolerate(getPlatformTotals()).catch(() => ({ data: null })),
    tolerate(listDeletionRequests()).catch(() => ({ data: null })),
    tolerate(getPlatformBilling()).catch(() => ({ data: null })),
    tolerate(listTenants({ limit: 100 })).catch(() => ({ data: null })),
  ]);
  const lastMonth = billing.data
    ? await tolerate(getPlatformBilling(previousPeriod(billing.data.period))).catch(() => ({ data: null }))
    : { data: null };
  const items = tenants.data?.items ?? [];
  const t = totals.data;
  return {
    totals: t
      ? { tenants: t.tenants, active: t.active_tenants, suspended: t.suspended_tenants, users: t.users, orders: t.orders, revenue: t.revenue }
      : null,
    deletions: (deletions.data?.open ?? []).map((d) => ({ id: d.id, name: d.name, requestedAt: d.requested_at, organisations: d.organisations })),
    blocked: (billing.data?.accounts ?? [])
      .filter((a) => a.usage.blocked && a.status !== "suspended")
      .map((a) => ({ id: a.tenant_id, name: a.name, orders: a.usage.orders, included: a.usage.included })),
    unpaid: (lastMonth.data?.accounts ?? [])
      .filter((a) => a.invoice?.status === "sent")
      .map((a) => ({ id: a.tenant_id, name: a.name, total: a.invoice!.total, period: a.invoice!.period })),
    trials: items.filter((x) => x.status === "trial").length,
    busiest: [...items]
      .filter((x) => x.status !== "suspended")
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 6)
      .map((x) => ({ id: x.id, name: x.display_name, orders: x.orders, status: x.status })),
  };
}
