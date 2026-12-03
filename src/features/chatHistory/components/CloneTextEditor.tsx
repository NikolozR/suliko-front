"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, RotateCcw, Search, Wand2, X } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/features/ui/components/ui/button";
import { Textarea } from "@/features/ui/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import { CloneRebuildError, getCloneText, rebuildClone } from "../services/chatService";
import type { CloneReport, CloneUnitText } from "../types/types.Chat";
import { joinMarks, plainText, splitMarks } from "../utils/cloneMarks";

interface Props {
  chatId: string;
  report?: CloneReport | null;
  /** The PDF was made again: show the new one and its report. */
  onRebuilt: (report: CloneReport) => void;
  /** Whether there are corrections not yet made into the PDF. */
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
}

/** Refusals with words of their own; anything else is "failed". */
const KNOWN = new Set([
  "document_changed",
  "original_removed",
  "too_old",
  "too_long",
  "unknown_piece",
  "too_many_attempts",
  "unavailable",
  "unsupported_script",
]);

/**
 * The clone's text, piece by piece, beside the PDF it makes. A person corrects the words; the PDF is
 * made again in the same design when they ask, free of charge. The styles inside a piece (a bold
 * word) are kept as separate parts, so they cannot be lost by editing.
 */
export default function CloneTextEditor({ chatId, report, onRebuilt, onDirtyChange, onClose }: Props) {
  const t = useTranslations("CloneEdit");
  const [units, setUnits] = useState<CloneUnitText[] | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [onlySmall, setOnlySmall] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    getCloneText(chatId)
      .then((text) => {
        if (cancelled) return;
        if (!text.editable) setBlocked(text.reason ?? "failed");
        else setUnits(text.units);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [chatId, attempt]);

  const changed = useMemo(
    () => (units ?? []).filter((u) => drafts[u.id] !== undefined && drafts[u.id] !== u.translation),
    [units, drafts],
  );
  useEffect(() => onDirtyChange(changed.length > 0), [changed.length, onDirtyChange]);

  // The report names a small piece by its page and the start of its original words.
  const small = useMemo(() => {
    const ids = new Set<string>();
    for (const warning of report?.warnings ?? []) {
      const unit = (units ?? []).find((u) => u.page === warning.page && plainText(u.text).startsWith(warning.text));
      if (unit) ids.add(unit.id);
    }
    return ids;
  }, [report, units]);

  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return (units ?? []).filter((u) => {
      if (onlySmall && !small.has(u.id)) return false;
      if (!needle) return true;
      const now = drafts[u.id] ?? u.translation;
      return (plainText(u.text) + "\n" + plainText(now)).toLocaleLowerCase().includes(needle);
    });
  }, [units, drafts, query, onlySmall, small]);

  const rebuild = async () => {
    if (changed.length === 0 || busy) return;
    setBusy(true);
    const edits = Object.fromEntries(changed.map((u) => [u.id, drafts[u.id]]));
    try {
      const next = await rebuildClone(chatId, edits);
      setUnits((prev) => (prev ?? []).map((u) => (u.id in edits ? { ...u, translation: edits[u.id] } : u)));
      setDrafts({});
      onRebuilt(next);
      toast.success(t("rebuilt", { count: changed.length }));
    } catch (error) {
      const code = error instanceof CloneRebuildError && KNOWN.has(error.code) ? error.code : "failed";
      toast.error(t(`errors.${code}`));
    } finally {
      setBusy(false);
    }
  };

  if (blocked) {
    return (
      <Panel onClose={onClose} title={t("title")} closeLabel={t("close")}>
        <p className="p-4 text-sm text-muted-foreground">{t(`blocked.${KNOWN.has(blocked) ? blocked : "failed"}`)}</p>
      </Panel>
    );
  }

  if (!units) {
    return (
      <Panel onClose={onClose} title={t("title")} closeLabel={t("close")}>
        {loadFailed ? (
          <div role="alert" className="p-4 text-sm">
            <p>{t("loadFailed")}</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </Button>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("loading")}
          </p>
        )}
      </Panel>
    );
  }

  let lastPage = 0;
  return (
    <Panel onClose={onClose} title={t("title")} closeLabel={t("close")}>
      <div className="space-y-2 border-b border-border p-3">
        <p className="text-xs text-muted-foreground">{t("intro")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[12rem] flex-1">
            <span className="sr-only">{t("search")}</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("search")}
              className="h-9 w-full rounded-md border border-input bg-transparent pl-8 pr-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>
          {small.size > 0 && (
            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-amber-300/60 px-2.5 text-sm">
              <input type="checkbox" checked={onlySmall} onChange={(e) => setOnlySmall(e.target.checked)} />
              {t("onlySmall", { count: small.size })}
            </label>
          )}
        </div>
      </div>

      <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-label={t("pieces")}>
        {shown.length === 0 && <li className="text-sm text-muted-foreground">{t("nothingFound")}</li>}
        {shown.map((unit) => {
          const heading = unit.page !== lastPage;
          lastPage = unit.page;
          return (
            <li key={unit.id} className="list-none">
              {heading && <h3 className="mb-2 mt-1 text-xs font-semibold uppercase text-muted-foreground">{t("page", { page: unit.page })}</h3>}
              <Piece
                unit={unit}
                value={drafts[unit.id] ?? unit.translation}
                small={small.has(unit.id)}
                onChange={(value) => setDrafts((prev) => ({ ...prev, [unit.id]: value }))}
                onUndo={() =>
                  setDrafts((prev) => {
                    const next = { ...prev };
                    delete next[unit.id];
                    return next;
                  })
                }
              />
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {t("changes", { count: changed.length })}
        </span>
        <div className="flex gap-2">
          {changed.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={() => setDrafts({})} disabled={busy}>
              {t("discard")}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={rebuild}
            disabled={changed.length === 0 || busy}
            className="suliko-default-bg text-white hover:opacity-90"
          >
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Wand2 className="mr-1.5 h-4 w-4" aria-hidden />}
            {busy ? t("rebuilding") : t("rebuild")}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function Panel({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col rounded-lg border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={closeLabel} className="h-8 w-8">
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      {children}
    </div>
  );
}

function Piece({
  unit,
  value,
  small,
  onChange,
  onUndo,
}: {
  unit: CloneUnitText;
  value: string;
  small: boolean;
  onChange: (value: string) => void;
  onUndo: () => void;
}) {
  const t = useTranslations("CloneEdit");
  const parts = useMemo(() => splitMarks(value), [value]);
  const edited = value !== unit.translation;
  // A mark typed by hand would be taken for a style.
  const setPart = (index: number, text: string) =>
    onChange(joinMarks(parts.map((p, i) => (i === index ? { ...p, text: text.replace(/<\/?s\d+>/g, "") } : p))));

  return (
    <div className={cn("rounded-md border p-2.5", small ? "border-amber-300/70 bg-amber-50/50 dark:bg-amber-950/20" : "border-border")}>
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-xs text-muted-foreground">{plainText(unit.text)}</p>
        <div className="flex shrink-0 items-center gap-1">
          {small && <span className="rounded bg-amber-200/70 px-1.5 text-[11px] text-amber-950">{t("smallBadge")}</span>}
          {edited && (
            <Button type="button" variant="ghost" size="icon" onClick={onUndo} aria-label={t("undo")} title={t("undo")} className="h-6 w-6">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {parts.length === 1 ? (
        <Textarea
          value={parts[0].text}
          onChange={(e) => setPart(0, e.target.value)}
          aria-label={t("translationOf", { text: plainText(unit.text).slice(0, 80) })}
          className={cn("min-h-0 resize-none py-1.5", edited && "border-suliko-default-color")}
        />
      ) : (
        <div className="space-y-1">
          <p className="text-[11px] text-muted-foreground">{t("partsHint")}</p>
          {parts.map((part, index) => (
            <Textarea
              key={index}
              value={part.text}
              onChange={(e) => setPart(index, e.target.value)}
              aria-label={t("part", { number: index + 1, text: plainText(unit.text).slice(0, 60) })}
              className={cn("min-h-0 resize-none border-l-4 py-1", edited && "border-suliko-default-color")}
            />
          ))}
        </div>
      )}
    </div>
  );
}
