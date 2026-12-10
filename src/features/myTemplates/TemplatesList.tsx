"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Lock, Pencil, Plus, Play, Trash2, Copy, Loader2 } from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/features/ui/components/ui/button";
import { Badge } from "@/features/ui/components/ui/badge";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { ConfirmDialog } from "@/features/ui/components/ui/confirm-dialog";
import { LoadError } from "@/shared/components/LoadError";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { copyTemplate, deleteMyTemplate, listAvailableTemplates, listMyTemplates } from "./service";
import type { MyTemplate } from "./types";

const selectClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * "My templates": the person's own templates (name, type, date; filter by type; edit, use, delete),
 * and below them the shared ones, which can be customized into a private copy.
 */
export default function TemplatesList() {
  const t = useTranslations("MyTemplates");
  const locale = useLocale();
  const router = useRouter();
  useDocumentTitle(t("title"));

  const [mine, setMine] = useState<MyTemplate[]>([]);
  const [shared, setShared] = useState<MyTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState("");
  const [toDelete, setToDelete] = useState<MyTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    try {
      // One call gives both lists: "available" is the person's own first, then the shared ones.
      const [own, available] = await Promise.all([listMyTemplates(), listAvailableTemplates()]);
      setMine(own);
      setShared(available.filter((x) => !x.is_private));
      setError(null);
    } catch (err) {
      console.error("[templates] load failed", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const types = useMemo(
    () => [...new Set(mine.map((x) => x.document_type).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [mine],
  );
  const visible = filter ? mine.filter((x) => x.document_type === filter) : mine;
  const sharedVisible = filter ? shared.filter((x) => x.document_type === filter) : shared;

  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setActionError("");
    try {
      await deleteMyTemplate(toDelete.id);
      setMine((prev) => prev.filter((x) => x.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("deleteFailed"));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function customize(template: MyTemplate) {
    setCopyingId(template.id);
    setActionError("");
    try {
      const copy = await copyTemplate(template.id);
      router.push(`/templates/${copy.id}/edit`);
    } catch (err) {
      // The 50-template limit comes back as a 400 with a message to show.
      setActionError(err instanceof Error ? err.message : t("copyFailed"));
      setCopyingId(null);
    }
  }

  if (error) return <div className="p-4 sm:p-6"><LoadError error={error} onRetry={load} /></div>;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button asChild>
          <Link href="/templates/new"><Plus className="size-4" />{t("add")}</Link>
        </Button>
      </div>

      {actionError && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {actionError}
        </p>
      )}

      {types.length > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("filterLabel")}</span>
          <select className={selectClass} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{t("filterAll")}</option>
            {types.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
      )}

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : visible.length === 0 ? (
        <Card className="items-center gap-3 p-8 text-center">
          <FileText className="size-8 text-muted-foreground" />
          <p className="font-medium">{filter ? t("noMatch") : t("empty")}</p>
          {!filter && <p className="max-w-md text-sm text-muted-foreground">{t("emptyHint")}</p>}
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((x) => (
            <li key={x.id}>
              <Card className="flex-row flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{x.name}</span>
                    <Badge variant="secondary"><Lock />{t("private")}</Badge>
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {x.document_type} · {t("updated", { date: date(x.updated_at || x.created_at) })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm"><Link href={`/templates/${x.id}/use`}><Play className="size-4" />{t("use")}</Link></Button>
                  <Button asChild size="sm" variant="outline"><Link href={`/templates/${x.id}/edit`}><Pencil className="size-4" />{t("edit")}</Link></Button>
                  <Button size="sm" variant="outline" onClick={() => setToDelete(x)} aria-label={t("delete")}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {!loading && sharedVisible.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">{t("sharedTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("sharedHint")}</p>
          </div>
          <ul className="space-y-3">
            {sharedVisible.map((x) => (
              <li key={x.id}>
                <Card className="flex-row flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-medium">{x.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{x.document_type}{x.country ? ` · ${x.country}` : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={copyingId === x.id} onClick={() => customize(x)}>
                      {copyingId === x.id ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
                      {copyingId === x.id ? t("customizing") : t("customize")}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => { if (!open) setToDelete(null); }}
        title={t("deleteTitle")}
        description={t("deleteBody", { name: toDelete?.name ?? "" })}
        confirmLabel={t("delete")}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
}
