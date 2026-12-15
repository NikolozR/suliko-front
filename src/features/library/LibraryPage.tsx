"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { getAllLanguages } from "@/features/translation/services/languageService";
import { deleteFromLibrary, listLibrary, saveToLibrary, type LibraryItem } from "./libraryService";

interface Lang {
  id: number;
  name: string;
}

/**
 * The person's library: sentences and terms saved with their translation. Whenever the same
 * wording turns up in a later translation into that language, it is translated the way it is
 * saved here.
 */
export default function LibraryPage() {
  const t = useTranslations("Library");
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [languages, setLanguages] = useState<Lang[]>([]);
  const [error, setError] = useState<"signedOut" | "failed" | null>(null);
  const [filter, setFilter] = useState(0);
  const [original, setOriginal] = useState("");
  const [translation, setTranslation] = useState("");
  const [language, setLanguage] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    listLibrary()
      .then((list) => {
        setItems(list);
        setError(null);
      })
      .catch((err: Error) => setError(/401/.test(err.message) ? "signedOut" : "failed"));
  }, []);

  useEffect(load, [load]);
  useEffect(() => {
    getAllLanguages()
      .then((list) => setLanguages(list.map((l) => ({ id: Number(l.id), name: l.name }))))
      .catch(() => undefined);
  }, []);

  const nameOf = useMemo(() => new Map(languages.map((l) => [l.id, l.name])), [languages]);
  const shown = (items ?? []).filter((i) => !filter || i.targetLanguageId === filter);
  const usedLanguages = [...new Set((items ?? []).map((i) => i.targetLanguageId))];

  const add = async () => {
    if (!original.trim() || !translation.trim() || !language) return;
    setSaving(true);
    try {
      await saveToLibrary(language, original, translation);
      setOriginal("");
      setTranslation("");
      load();
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: LibraryItem) => {
    const before = items;
    setItems((now) => (now ?? []).filter((i) => i.id !== item.id));
    try {
      await deleteFromLibrary(item.id);
    } catch {
      setItems(before);
      toast.error(t("deleteFailed"));
    }
  };

  if (error === "signedOut")
    return (
      <p role="alert" className="p-6 text-sm">
        {t("signedOut")}
      </p>
    );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t("intro")}</p>
      </header>

      <section aria-label={t("addTitle")} className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">{t("addTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            {t("original")}
            <Input value={original} onChange={(e) => setOriginal(e.target.value)} maxLength={1000} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            {t("translation")}
            <Input value={translation} onChange={(e) => setTranslation(e.target.value)} maxLength={1000} />
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            {t("language")}
            <select
              value={language}
              onChange={(e) => setLanguage(Number(e.target.value))}
              className="block h-9 min-w-48 rounded-md border border-input bg-background px-2 text-sm text-foreground"
            >
              <option value={0}>{t("chooseLanguage")}</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="button" onClick={add} disabled={saving || !original.trim() || !translation.trim() || !language}>
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Plus className="mr-1.5 h-4 w-4" aria-hidden />}
            {t("add")}
          </Button>
        </div>
      </section>

      <section aria-label={t("listTitle")} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {t("listTitle")} {items ? `(${shown.length})` : ""}
          </h2>
          {usedLanguages.length > 1 && (
            <select
              value={filter}
              onChange={(e) => setFilter(Number(e.target.value))}
              aria-label={t("language")}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value={0}>{t("allLanguages")}</option>
              {usedLanguages.map((id) => (
                <option key={id} value={id}>
                  {nameOf.get(id) ?? `#${id}`}
                </option>
              ))}
            </select>
          )}
        </div>

        {error === "failed" ? (
          <p role="alert" className="text-sm">
            {t("loadFailed")}{" "}
            <Button type="button" variant="outline" size="sm" onClick={load}>
              {t("retry")}
            </Button>
          </p>
        ) : !items ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : shown.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {shown.map((item) => (
              <li key={item.id} className="flex items-start gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xs text-muted-foreground">{item.original}</p>
                  <p className="mt-0.5 break-words text-sm">{item.translation}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground/80">
                    {nameOf.get(item.targetLanguageId) ?? `#${item.targetLanguageId}`} · {t(item.kind === "Sentence" ? "sentence" : "term")}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(item)}
                  aria-label={t("remove", { text: item.original.slice(0, 40) })}
                  title={t("remove", { text: item.original.slice(0, 40) })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
