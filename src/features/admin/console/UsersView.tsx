"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { adminApi, keys, type UserFilter, type UserSort } from "./api";
import { ago, csv, day, fullName, money, nf, tierLabel } from "./format";
import { useAdminQuery, useConsole, useDebounced, useInternal } from "./store";
import { Card, Chip, ErrorLine, Loading, PageHead, Pill } from "./ui";

const FILTERS: { id: UserFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "paying", label: "Paying" },
  { id: "active", label: "Active this week" },
  { id: "new", label: "New this week" },
  { id: "empty", label: "Paying, no pages left" },
  { id: "google", label: "Google sign-in" },
];

const COLUMNS: { label: string; sort?: UserSort; numeric?: boolean }[] = [
  { label: "User", sort: "name" },
  { label: "Phone" },
  { label: "Tier" },
  { label: "Pages left", sort: "balance", numeric: true },
  { label: "Paid", sort: "paid", numeric: true },
  { label: "Signed up", sort: "created" },
  { label: "Last active", sort: "lastActivity" },
];

const PAGE_SIZE = 25;

/** Everyone on suliko.ge, searched, filtered, sorted and paged by the API. The address keeps the view. */
export function UsersView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const internal = useInternal();
  const openUser = useConsole((s) => s.openUser);

  const filter = (params.get("filter") as UserFilter) || "all";
  const sort = (params.get("sort") as UserSort) || "created";
  const dir = params.get("dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [text, setText] = useState(params.get("q") ?? "");
  const q = useDebounced(text.trim(), 200);

  const setParams = (next: Record<string, string | null>) => {
    const query = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") query.delete(k);
      else query.set(k, v);
    }
    const s = query.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  useEffect(() => {
    if ((params.get("q") ?? "") !== q) setParams({ q: q || null, page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // A user to open from a link (?user=<id>).
  useEffect(() => {
    const id = params.get("user");
    if (id) openUser(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const query = { q, filter, sort, dir, page, pageSize: PAGE_SIZE, includeInternal: internal } as const;
  const { data, error, loading, refreshing } = useAdminQuery(keys.users(query), () => adminApi.users(query));
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const from = data && data.total ? (page - 1) * PAGE_SIZE + 1 : 0;

  return (
    <div className="max-w-[1320px]">
      <PageHead
        title="Users"
        note={data ? `${nf(data.counts.all)} people. Search and filters run on the server, ${PAGE_SIZE} at a time.` : "Search and filters run on the server."}
      >
        <button
          type="button"
          disabled={!data?.items.length}
          className="border-border hover:bg-accent h-9 rounded-md border px-3 text-sm font-medium disabled:opacity-50 pointer-coarse:h-11"
          onClick={() => {
            if (!data) return;
            const text = csv([
              ["Name", "Phone", "Email", "Tier", "Pages left", "Paid GEL", "Signed up", "Last active", "Id"],
              ...data.items.map((u) => [fullName(u), u.phoneNumber, u.email, tierLabel(u.tier), u.balance, u.paidGel, u.createdAt, u.lastActivityAt, u.id]),
            ]);
            navigator.clipboard.writeText(text).then(
              () => toast.success(`Copied ${data.items.length} rows as CSV`),
              () => toast.error("The browser did not allow copying"),
            );
          }}
        >
          Copy this page as CSV
        </button>
      </PageHead>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name, phone, email, referral code or id"
          aria-label="Search users"
          data-shortcut="input"
          className="border-border bg-card h-9 min-w-0 flex-[1_1_240px] rounded-md border px-3 text-base md:max-w-sm pointer-coarse:h-11"
        />
        {FILTERS.map((f) => (
          <Chip key={f.id} on={filter === f.id} onClick={() => setParams({ filter: f.id === "all" ? null : f.id, page: null })} label={f.label} count={data?.counts[f.id]} />
        ))}
      </div>

      <Card>
        <ErrorLine error={error} />
        {loading ? (
          <Loading rows={10} />
        ) : (
          <div className={refreshing ? "opacity-70 transition-opacity" : undefined}>
            <div className="overflow-x-auto">
              <table className="console-stack w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {COLUMNS.map((c) => (
                      <th key={c.label} className={`border-border text-muted-foreground border-b px-3 py-2.5 text-[13px] font-medium whitespace-nowrap ${c.numeric ? "text-right" : "text-left"}`}>
                        {c.sort ? (
                          <button
                            type="button"
                            className="hover:text-foreground"
                            onClick={() =>
                              setParams({
                                sort: c.sort === "created" ? null : c.sort!,
                                dir: sort === c.sort ? (dir === "desc" ? "asc" : null) : c.sort === "name" ? "asc" : null,
                                page: null,
                              })
                            }
                          >
                            {c.label}
                            {sort === c.sort ? (dir === "asc" ? " ↑" : " ↓") : ""}
                          </button>
                        ) : (
                          c.label
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((u) => (
                    <tr
                      key={u.id}
                      data-row
                      tabIndex={0}
                      onClick={() => openUser(u.id)}
                      className="border-border hover:bg-accent/60 focus:bg-accent/60 cursor-pointer border-b outline-none focus:shadow-[inset_3px_0_0_var(--suliko-default-color)]"
                    >
                      <td data-label="User" className="px-3 py-2.5">
                        <div className="min-w-0">
                          <b className="font-semibold">{fullName(u)}</b> {u.isInternal && <Pill tone="info">Ours</Pill>}
                          <small className="text-muted-foreground block truncate text-[13px]">{u.email || `${u.signIn} sign-in`}</small>
                        </div>
                      </td>
                      <td data-label="Phone" className="px-3 py-2.5 whitespace-nowrap">{u.phoneNumber || "–"}</td>
                      <td data-label="Tier" className="px-3 py-2.5">{tierLabel(u.tier)}</td>
                      <td data-label="Pages left" className="px-3 py-2.5 text-right tabular-nums">{nf(u.balance)}</td>
                      <td data-label="Paid" className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{u.paidGel ? money(u.paidGel) : <span className="text-muted-foreground">–</span>}</td>
                      <td data-label="Signed up" className="px-3 py-2.5 whitespace-nowrap">{day(u.createdAt)}</td>
                      <td data-label="Last active" className="px-3 py-2.5 whitespace-nowrap">{ago(u.lastActivityAt)}</td>
                    </tr>
                  ))}
                  {data && data.items.length === 0 && (
                    <tr>
                      <td colSpan={COLUMNS.length} className="text-muted-foreground px-3 py-8 text-center">
                        {q ? `No user matches "${q}". Search looks at name, phone, email, sign-in name, referral code and id.` : "No users in this view."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="text-muted-foreground flex flex-wrap items-center justify-end gap-2 px-3 py-2.5 text-[13.5px]">
              {data ? `${from}–${Math.min(data.total, page * PAGE_SIZE)} of ${nf(data.total)}` : ""}
              <button type="button" disabled={page <= 1} onClick={() => setParams({ page: page - 1 > 1 ? String(page - 1) : null })} className="border-border hover:bg-accent h-9 rounded-md border px-3 disabled:opacity-50 pointer-coarse:h-11">
                Previous
              </button>
              <button type="button" disabled={page >= pages} onClick={() => setParams({ page: String(page + 1) })} className="border-border hover:bg-accent h-9 rounded-md border px-3 disabled:opacity-50 pointer-coarse:h-11">
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
