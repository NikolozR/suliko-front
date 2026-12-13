"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { adminApi, keys } from "./api";
import { dateTime, jobStatus, nf } from "./format";
import { useAdminQuery, useConsole, useInternal } from "./store";
import { Card, Chip, ErrorLine, Figure, Loading, PageHead, Pill } from "./ui";

const STATUSES = [
  { id: "all", label: "All", key: null },
  { id: "failed", label: "Failed", key: "Failed" },
  { id: "processing", label: "Running", key: "Processing" },
  { id: "completed", label: "Done", key: "Completed" },
] as const;

const PAGE_SIZE = 25;

const duration = (from: string, to: string | null) => {
  const s = Math.max(0, Math.round(((to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime()) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

/** This week's translation jobs (the API keeps them seven days), newest first, with errors. */
export function TranslationsView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const internal = useInternal();
  const openUser = useConsole((s) => s.openUser);
  const state = (params.get("status") ?? "all") as (typeof STATUSES)[number]["id"];
  const page = Math.max(1, Number(params.get("page")) || 1);

  const go = (next: Record<string, string | null>) => {
    const query = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null) query.delete(k);
      else query.set(k, v);
    }
    const s = query.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const query = { status: state, page, pageSize: PAGE_SIZE, includeInternal: internal };
  const { data, error, loading, refreshing } = useAdminQuery(keys.translations(query), () => adminApi.translations(query));
  const by = data?.byStatus ?? {};
  const all = Object.values(by).reduce((a, b) => a + b, 0);
  const finished = (by.Completed ?? 0) + (by.Failed ?? 0);
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="max-w-[1320px]">
      <PageHead title="Translations" note="Files translated on suliko.ge in the last seven days, newest first. Older jobs are not kept." />
      <div className="mb-3.5 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
        <Figure label="Jobs this week" value={nf(all)} />
        <Figure label="Success rate" value={finished ? `${(((by.Completed ?? 0) / finished) * 100).toFixed(1)}%` : "–"} />
        <Figure label="Failed" value={nf(by.Failed ?? 0)} />
        <Figure label="Running now" value={nf(by.Processing ?? 0)} />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <Chip key={s.id} on={state === s.id} onClick={() => go({ status: s.id === "all" ? null : s.id, page: null })} label={s.label} count={s.key ? (by[s.key] ?? 0) : all} />
        ))}
      </div>
      <Card>
        <ErrorLine error={error} />
        {loading ? (
          <Loading rows={10} />
        ) : (
          <div className={refreshing ? "opacity-70" : undefined}>
            <div className="overflow-x-auto">
              <table className="console-stack w-full border-collapse text-sm">
                <thead>
                  <tr className="text-muted-foreground text-left text-[13px]">
                    {["Started", "User", "File", "Status", "Time or error"].map((h) => (
                      <th key={h} className="border-border border-b px-3 py-2.5 font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((j) => {
                    const [word, tone] = jobStatus(j.status);
                    const failed = j.status === "Failed";
                    return (
                      <tr key={j.jobId} data-row tabIndex={0} onClick={() => openUser(j.userId)} className="border-border hover:bg-accent/60 focus:bg-accent/60 cursor-pointer border-b outline-none focus:shadow-[inset_3px_0_0_var(--suliko-default-color)]">
                        <td data-label="Started" className="px-3 py-2.5 whitespace-nowrap">{dateTime(j.createdAt)}</td>
                        <td data-label="User" className="px-3 py-2.5">{j.userName ?? j.userId}</td>
                        <td data-label="File" className="px-3 py-2.5">
                          <div className="min-w-0">
                            <span className="block max-w-[28ch] truncate">{j.fileName ?? "Untitled"}</span>
                            <small className="text-muted-foreground text-[13px] uppercase">
                              {j.fileType}, {nf(j.fileSizeKB)} KB
                            </small>
                          </div>
                        </td>
                        <td data-label="Status" className="px-3 py-2.5">
                          <Pill tone={tone}>{word}</Pill>
                          {j.status === "Processing" && <small className="text-muted-foreground ml-1.5 text-[13px]">{j.progress}%</small>}
                        </td>
                        <td data-label="Time or error" className={`px-3 py-2.5 ${failed ? "text-destructive" : ""}`}>
                          {failed ? (j.error ?? "No error recorded") : j.status === "Processing" ? `${duration(j.createdAt, null)} so far` : duration(j.createdAt, j.completedAt)}
                        </td>
                      </tr>
                    );
                  })}
                  {data && data.items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-muted-foreground px-3 py-8 text-center">
                        No translations in this view.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="text-muted-foreground flex flex-wrap items-center justify-end gap-2 px-3 py-2.5 text-[13.5px]">
              {data ? `${nf(data.total)} jobs` : ""}
              <button type="button" disabled={page <= 1} onClick={() => go({ page: page - 1 > 1 ? String(page - 1) : null })} className="border-border hover:bg-accent h-9 rounded-md border px-3 disabled:opacity-50 pointer-coarse:h-11">
                Previous
              </button>
              <button type="button" disabled={page >= pages} onClick={() => go({ page: String(page + 1) })} className="border-border hover:bg-accent h-9 rounded-md border px-3 disabled:opacity-50 pointer-coarse:h-11">
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
