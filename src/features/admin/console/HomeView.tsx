"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { cn } from "@office/shared/lib/utils";

import { adminApi, keys, PERIODS, type Attention, type MetricKey, type Period, type Summary } from "./api";
import { ago, day, delta, fullName, hour, money, nf, pct, status } from "./format";
import type { ConsoleAccess } from "./nav";
import type { OfficeHome } from "./server";
import { useAdminQuery, useConsole, useInternal, useNow } from "./store";
import { TrendChart } from "./TrendChart";
import { Avatar, Card, Delta, ErrorLine, Loading, PageHead, Pill, Spark } from "./ui";

const METRICS: { key: MetricKey; label: string; format: (v: number | null) => string; points?: boolean }[] = [
  { key: "revenue", label: "Revenue", format: (v) => money(v) },
  { key: "payers", label: "Paying users", format: nf },
  { key: "signups", label: "New signups", format: nf },
  { key: "pages", label: "Pages translated", format: nf },
  { key: "success", label: "Success rate", format: pct, points: true },
  { key: "active", label: "Active users", format: nf },
];

type Severity = "high" | "medium" | "low";
interface Concern {
  severity: Severity;
  title: string;
  detail: string;
  href?: string;
  office?: boolean;
  userId?: string;
}

function concerns(a: Attention | undefined, office: OfficeHome | null, now: number): Concern[] {
  const out: Concern[] = [];
  if (a) {
    if (a.declinedPayments > 0)
      out.push({
        severity: "high",
        title: `${a.declinedPayments} card ${a.declinedPayments === 1 ? "payment" : "payments"} declined in the last 24 hours`,
        detail: a.declineReasons.map((r) => (r.count > 1 ? `${r.text} (${r.count})` : r.text)).join(", ") || "The bank gave no reason",
        href: "/admin/revenue?status=failed",
      });
    for (const job of a.stuckTranslations)
      out.push({
        severity: "high",
        title: `Translation running for ${Math.round((now - new Date(job.createdAt).getTime()) / 60000)} min`,
        detail: `${job.fileName ?? job.fileType}, ${job.userName ?? "unknown user"}, ${job.progress}%`,
        userId: job.userId,
      });
    if (a.failedTranslations > 0)
      out.push({
        severity: "medium",
        title: `${a.failedTranslations} ${a.failedTranslations === 1 ? "translation" : "translations"} failed in the last 24 hours`,
        detail: a.failureMessages.slice(0, 2).map((m) => m.text).join(", "),
        href: "/admin/translations?status=failed",
      });
  }
  if (office) {
    for (const b of office.blocked)
      out.push({ severity: "high", title: `${b.name}: all ${b.included} orders of the month used`, detail: "New orders are refused until the package is raised", href: `/admin/workspaces/tenants/${b.id}`, office: true });
    for (const u of office.unpaid)
      out.push({ severity: "medium", title: `${u.name}: ${u.period} invoice not paid`, detail: `${money(Number(u.total))}, sent and still open`, href: "/admin/workspaces/billing", office: true });
    for (const d of office.deletions)
      out.push({ severity: "medium", title: `${d.name} asked to delete their account`, detail: `${d.organisations.join(", ") || "No organisation"}, ${ago(d.requestedAt, now)}`, href: "/admin/workspaces", office: true });
  }
  if (a && a.payingUsersWithoutPages > 0)
    out.push({
      severity: "low",
      title: `${a.payingUsersWithoutPages} paying ${a.payingUsersWithoutPages === 1 ? "user has" : "users have"} no pages left`,
      detail: "Likely to buy again, or to write to support",
      href: "/admin/users?filter=empty",
    });
  return out;
}

const DOT: Record<Severity, string> = { high: "bg-red-600", medium: "bg-amber-500", low: "bg-muted-foreground" };
const PERIOD_KEY = "admin-console-period";
const METRIC_KEY = "admin-console-metric";

export function HomeView({
  locale,
  access,
  initialPeriod,
  initialInternal,
  initialSummary,
  initialAttention,
  office,
}: {
  locale: string;
  access: ConsoleAccess;
  initialPeriod: Period;
  initialInternal: boolean;
  initialSummary: Summary | null;
  initialAttention: Attention | null;
  office: OfficeHome | null;
}) {
  const internal = useInternal();
  const router = useRouter();
  const openUser = useConsole((s) => s.openUser);
  const [period, setPeriod] = useState<Period>(initialPeriod);
  const [metric, setMetric] = useState<MetricKey>("revenue");

  useEffect(() => {
    try {
      const p = localStorage.getItem(PERIOD_KEY) as Period | null;
      if (p && PERIODS.some((x) => x.id === p)) setPeriod(p);
      const m = localStorage.getItem(METRIC_KEY) as MetricKey | null;
      if (m && METRICS.some((x) => x.key === m)) setMetric(m);
    } catch {
      // No storage: the defaults stand.
    }
  }, []);

  const same = period === initialPeriod && internal === initialInternal;
  const summary = useAdminQuery(
    access.translate ? keys.summary(period, internal) : null,
    () => adminApi.summary(period, internal),
    same ? (initialSummary ?? undefined) : undefined,
  );
  const attention = useAdminQuery(
    access.translate ? keys.attention(internal) : null,
    () => adminApi.attention(internal),
    internal === initialInternal ? (initialAttention ?? undefined) : undefined,
  );
  const paymentsQuery = { status: "all", pageSize: 6, includeInternal: internal };
  const payments = useAdminQuery(access.translate ? keys.payments(paymentsQuery) : null, () => adminApi.payments(paymentsQuery));
  const usersQuery = { sort: "created" as const, dir: "desc" as const, pageSize: 6, includeInternal: internal };
  const users = useAdminQuery(access.translate ? keys.users(usersQuery) : null, () => adminApi.users(usersQuery));

  const s = summary.data;
  const periodName = PERIODS.find((p) => p.id === period)?.name ?? "30 days";
  const revenue = s?.metrics.revenue;
  const change = revenue && revenue.previous ? Math.round(((revenue.current! - revenue.previous) / revenue.previous) * 100) : null;
  const title = !access.translate
    ? "Suliko Office at a glance"
    : !revenue
      ? "Home"
      : change === null
        ? `${money(revenue.current)} revenue in the last ${periodName}`
        : `Revenue ${change >= 0 ? "up" : "down"} ${Math.abs(change)}% on the previous ${periodName}`;
  const labels = (s?.buckets ?? []).map((b) => (period === "24h" ? hour(b) : day(b)));
  const chosen = METRICS.find((m) => m.key === metric)!;
  const clock = useNow();
  const now = clock ?? Date.parse(attention.data?.generatedAtUtc ?? "") ?? 0;
  const list = concerns(attention.data, office, Number.isFinite(now) ? now : 0);
  const go = (c: Concern) => {
    if (c.userId) openUser(c.userId);
    else if (c.href && c.office) window.location.assign(`/${locale}${c.href}`);
    else if (c.href) router.push(`/${locale}${c.href}`);
  };

  return (
    <div className="max-w-[1320px]">
      <PageHead
        title={title}
        note={
          <>
            {clock !== null && `${new Date(clock).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}. `}
            {access.translate && "Click a figure to chart it. "}
            {access.translate && !internal && "Our own accounts are left out."}
          </>
        }
      >
        {access.translate && (
          <div className="bg-muted/60 border-border inline-flex rounded-lg border p-0.5" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={period === p.id}
                onClick={() => {
                  setPeriod(p.id);
                  try {
                    localStorage.setItem(PERIOD_KEY, p.id);
                  } catch {}
                }}
                className={cn(
                  "h-8 rounded-md px-3 text-sm pointer-coarse:h-10",
                  period === p.id ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </PageHead>

      {access.translate && (
        <>
          <ErrorLine error={summary.error} />
          <div className="mb-3.5 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
            {METRICS.map((m) => {
              const value = s?.metrics[m.key];
              const d = value ? delta(value.current, value.previous, m.points) : null;
              const other = m.key === "revenue" ? (s?.otherRevenue ?? []).filter((o) => o.current > 0) : [];
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={metric === m.key}
                  onClick={() => {
                    setMetric(m.key);
                    try {
                      localStorage.setItem(METRIC_KEY, m.key);
                    } catch {}
                  }}
                  className={cn(
                    "bg-card flex min-w-0 flex-col rounded-xl border px-3.5 pt-3 pb-2 text-left",
                    metric === m.key ? "border-suliko-default-color ring-suliko-default-color ring-1" : "border-border hover:border-foreground/30",
                  )}
                >
                  <span className="text-muted-foreground text-[13.5px]">{m.label}</span>
                  <span className="truncate text-[23px] leading-tight font-semibold tabular-nums">
                    {value ? m.format(value.current) : summary.loading ? "…" : "–"}
                    {other.map((o) => (
                      <small key={o.currency} className="text-muted-foreground ml-1.5 text-[13px] font-normal">
                        + {money(o.current, o.currency)}
                      </small>
                    ))}
                  </span>
                  {d ? <Delta {...d} /> : <span className="text-[13px]">&nbsp;</span>}
                  <Spark values={value?.series ?? []} />
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className={cn("mb-3.5 grid gap-3.5", access.translate && "@4xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        {access.translate && (
          <Card title={`${chosen.label}, last ${periodName}`}>
            {s ? (
              <TrendChart
                current={s.metrics[metric].series}
                previous={s.metrics[metric].previousSeries}
                labels={labels}
                format={chosen.format}
                label={`${chosen.label} by ${period === "24h" ? "hour" : "day"}, with the period before dashed`}
              />
            ) : (
              <Loading rows={5} />
            )}
          </Card>
        )}
        <Card
          title={
            <>
              Needs attention{" "}
              <Pill tone={list.some((c) => c.severity === "high") ? "bad" : list.length ? "info" : "ok"}>{list.length}</Pill>
            </>
          }
        >
          {attention.loading ? (
            <Loading rows={4} />
          ) : list.length === 0 ? (
            <p className="text-muted-foreground px-4 pb-4 text-sm">Nothing needs you right now.</p>
          ) : (
            <ul className="px-2 pb-2">
              {list.map((c, i) => (
                <li key={i}>
                  <button
                    type="button"
                    data-row
                    onClick={() => go(c)}
                    className="hover:bg-accent focus-visible:bg-accent flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none"
                  >
                    <span className={cn("mt-2 size-2 flex-none rounded-full", DOT[c.severity])} aria-hidden="true" />
                    <span className="min-w-0">
                      <b className="block text-[14.5px] font-semibold">{c.title}</b>
                      <span className="text-muted-foreground text-[13.5px]">{c.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ErrorLine error={attention.error} />
        </Card>
      </div>

      <div className="grid gap-3.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {access.translate && (
          <Card title="Latest payments" action={<Link href={`/${locale}/admin/revenue`} className="text-suliko-default-color hover:underline">All payments</Link>}>
            {payments.loading ? (
              <Loading rows={4} />
            ) : (
              <ul className="px-2 pb-2">
                {(payments.data?.items ?? []).map((p) => {
                  const [word, tone] = status(p.status);
                  const name = p.userName || p.email || "Unknown";
                  return (
                    <li key={p.orderId}>
                      <button type="button" data-row disabled={!p.userId} onClick={() => p.userId && openUser(p.userId)} className="hover:bg-accent flex w-full items-center gap-2.5 rounded-lg p-2 text-left">
                        <Avatar name={name} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{name}</span>
                          <small className="text-muted-foreground text-[13px]">{ago(p.createdAt)}</small>
                        </span>
                        <span className="text-right whitespace-nowrap tabular-nums">
                          {money(p.amount, p.currency)}
                          <small className="block">
                            <Pill tone={tone}>{word}</Pill>
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <ErrorLine error={payments.error} />
          </Card>
        )}
        {access.translate && (
          <Card title="Newest users" action={<Link href={`/${locale}/admin/users`} className="text-suliko-default-color hover:underline">All users</Link>}>
            {users.loading ? (
              <Loading rows={4} />
            ) : (
              <ul className="px-2 pb-2">
                {(users.data?.items ?? []).map((u) => (
                  <li key={u.id}>
                    <button type="button" data-row onClick={() => openUser(u.id)} className="hover:bg-accent flex w-full items-center gap-2.5 rounded-lg p-2 text-left">
                      <Avatar name={fullName(u)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{fullName(u)}</span>
                        <small className="text-muted-foreground text-[13px]">
                          {u.signIn} · {ago(u.createdAt)}
                        </small>
                      </span>
                      <span className="text-muted-foreground text-right text-[13px] whitespace-nowrap">{nf(u.balance)} pages</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <ErrorLine error={users.error} />
          </Card>
        )}
        {office && (
          <Card title="Bureaus by orders" action={<a href={`/${locale}/admin/workspaces`} className="text-suliko-default-color hover:underline">All bureaus</a>}>
            {office.totals && (
              <p className="text-muted-foreground px-4 pb-1 text-[13.5px]">
                {nf(office.totals.tenants)} accounts, {nf(office.totals.active)} active, {office.trials} on trial, {nf(office.totals.orders)} orders in all.
              </p>
            )}
            <ul className="px-2 pb-2">
              {office.busiest.map((b) => {
                const top = office.busiest[0]?.orders || 1;
                return (
                  <li key={b.id}>
                    <a href={`/${locale}/admin/workspaces/tenants/${b.id}`} data-row className="hover:bg-accent block rounded-lg p-2">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate">{b.name}</span>
                        {b.status === "trial" && <Pill tone="info">Trial</Pill>}
                      </span>
                      <span className="text-muted-foreground flex items-center gap-2 text-[13px]">
                        <span className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                          <span className="bg-suliko-default-color block h-full rounded-full" style={{ width: `${(b.orders / top) * 100}%` }} />
                        </span>
                        <span className="tabular-nums">{nf(b.orders)}</span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
