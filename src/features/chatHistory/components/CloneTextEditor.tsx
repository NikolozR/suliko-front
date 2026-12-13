"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownRight, Check, Loader2, RotateCcw, X } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/features/ui/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { countNameMarks, labelToToken, tokenToLabel } from "@/features/translation/utils/nameMarks";
import { CloneRebuildError, getCloneText, rebuildClone } from "../services/chatService";
import type { CloneReport, CloneUnitText } from "../types/types.Chat";
import { joinMarks, plainText, splitMarks } from "../utils/cloneMarks";
import { pieceAt, readingOrder } from "../utils/cloneOrder";

/** The piece being worked on, for the PDF beside the editor to show. */
export interface ActivePiece {
  id: string;
  page: number;
  /** What to look for on the page: the translation the PDF has now, then the original words. */
  texts: string[];
  /** Which of the same text on that page it is: 0 for the first. */
  occurrence: number;
  /** Where it is on the page, when the engine said: marked there without looking for the words. */
  box?: number[] | null;
}

/** A click on the translated PDF: the piece there is opened. A new `key` for each click. */
export interface PagePick {
  key: number;
  page: number;
  /** Shares of the page's width and height from its top left. */
  x: number;
  y: number;
}

interface Props {
  chatId: string;
  report?: CloneReport | null;
  /** The PDF was made again: show the new one and its report. */
  onRebuilt: (report: CloneReport) => void;
  /** Whether there are corrections not yet made into the PDF. */
  onDirtyChange: (dirty: boolean) => void;
  /** The piece being worked on changed (null: none). */
  onActiveChange?: (piece: ActivePiece | null) => void;
  /** Where the translated PDF was last clicked. */
  pick?: PagePick | null;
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

/** How long a piece shows that it was made into the PDF. */
const UPDATED_MS = 2600;

/**
 * The clone's text, piece by piece, beside the PDF it makes. A person corrects the words; the PDF is
 * made again in the same design when they ask, free of charge. The piece being worked on is marked
 * on the PDF. The styles inside a piece (a bold word) are separate parts, so they cannot be lost.
 *
 * The pieces are listed as they are read, and a click on the text of the PDF opens its piece.
 *
 * Keys: Ctrl/⌘+Enter makes the PDF, Alt+↑/↓ moves between pieces, Esc leaves the piece.
 */
export default function CloneTextEditor({ chatId, report, onRebuilt, onDirtyChange, onActiveChange, pick = null, onClose }: Props) {
  const t = useTranslations("CloneEdit");
  const [units, setUnits] = useState<CloneUnitText[] | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [updated, setUpdated] = useState<Set<string>>(new Set());
  const rows = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    getCloneText(chatId)
      .then((text) => {
        if (cancelled) return;
        if (!text.editable) setBlocked(text.reason ?? "failed");
        else setUnits(readingOrder(text.units));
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

  // The report names a shrunk piece by its page and the start of its original words.
  const shrunk = useMemo(() => {
    const scales = new Map<string, number>();
    for (const warning of report?.warnings ?? []) {
      const unit = (units ?? []).find((u) => u.page === warning.page && plainText(u.text).startsWith(warning.text));
      if (unit) scales.set(unit.id, warning.scale);
    }
    return scales;
  }, [report, units]);

  // What the PDF beside it should mark: the piece as the PDF has it now, not as it is being typed.
  const onActiveRef = useRef(onActiveChange);
  onActiveRef.current = onActiveChange;
  useEffect(() => {
    const unit = units?.find((u) => u.id === active);
    if (!unit || !units) {
      onActiveRef.current?.(null);
      return;
    }
    // The PDF shows a name mark as its label, not as the token.
    const now = tokenToLabel(plainText(unit.translation));
    const occurrence = units.filter(
      (u) => u.page === unit.page && units.indexOf(u) < units.indexOf(unit) && plainText(u.translation) === now,
    ).length;
    onActiveRef.current?.({ id: unit.id, page: unit.page, texts: [now, plainText(unit.text)], occurrence, box: unit.box });
  }, [active, units]);
  useEffect(() => () => onActiveRef.current?.(null), []);

  const focusPiece = useCallback((id: string) => {
    const row = rows.current.get(id);
    row?.querySelector("textarea")?.focus();
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  // A click on the PDF opens the piece there. Only for a new click: not again when the text changes.
  const pickKey = pick?.key;
  useEffect(() => {
    if (!pick || !units) return;
    const unit = pieceAt(units, pick.page, pick.x, pick.y);
    if (unit) {
      setActive(unit.id);
      focusPiece(unit.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickKey]);

  const rebuild = useCallback(async () => {
    if (changed.length === 0 || busy) return;
    setBusy(true);
    const edits = Object.fromEntries(changed.map((u) => [u.id, drafts[u.id]]));
    try {
      const next = await rebuildClone(chatId, edits);
      setUnits((prev) => (prev ?? []).map((u) => (u.id in edits ? { ...u, translation: edits[u.id] } : u)));
      setDrafts({});
      setUpdated(new Set(Object.keys(edits)));
      onRebuilt(next);
      toast.success(t("rebuilt", { count: changed.length }));
    } catch (error) {
      const code = error instanceof CloneRebuildError && KNOWN.has(error.code) ? error.code : "failed";
      toast.error(t(`errors.${code}`));
    } finally {
      setBusy(false);
    }
  }, [busy, changed, chatId, drafts, onRebuilt, t]);

  useEffect(() => {
    if (updated.size === 0) return;
    const timer = setTimeout(() => setUpdated(new Set()), UPDATED_MS);
    return () => clearTimeout(timer);
  }, [updated]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!units) return;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void rebuild();
      return;
    }
    if (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const index = units.findIndex((u) => u.id === active);
      const next = units[Math.min(units.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)))];
      if (next) focusPiece(next.id);
      return;
    }
    if (event.key === "Escape" && active) {
      (document.activeElement as HTMLElement | null)?.blur();
      setActive(null);
    }
  };

  if (blocked) {
    return (
      <Panel onClose={onClose} title={t("title")} closeLabel={t("close")}>
        <p className="p-5 text-sm text-muted-foreground">{t(`blocked.${KNOWN.has(blocked) ? blocked : "failed"}`)}</p>
      </Panel>
    );
  }

  if (!units) {
    return (
      <Panel onClose={onClose} title={t("title")} closeLabel={t("close")}>
        {loadFailed ? (
          <div role="alert" className="p-5 text-sm">
            <p>{t("loadFailed")}</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </Button>
          </div>
        ) : (
          <div role="status" aria-label={t("loading")} className="space-y-3 p-4">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="animate-pulse space-y-2 rounded-xl p-3">
                <div className="h-2.5 w-1/3 rounded-full bg-muted" />
                <div className="h-4 w-4/5 rounded-full bg-muted" />
              </div>
            ))}
          </div>
        )}
      </Panel>
    );
  }

  // Pieces the engine gave a place to can be found by clicking the PDF.
  const placed = units.some((u) => u.box);
  let lastPage = 0;
  return (
    <Panel onClose={onClose} title={t("title")} closeLabel={t("close")} count={changed.length > 0 ? t("changes", { count: changed.length }) : null}>
      <ol
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3"
        aria-label={t("pieces")}
        onKeyDown={onKeyDown}
      >
        {units.map((unit) => {
          const heading = unit.page !== lastPage;
          lastPage = unit.page;
          return (
            <li
              key={unit.id}
              ref={(element) => {
                if (element) rows.current.set(unit.id, element);
                else rows.current.delete(unit.id);
              }}
              className="list-none"
            >
              {heading && (
                <div className="sticky top-0 z-10 -mx-2 flex items-center gap-2 bg-background/85 px-3 pb-1.5 pt-3 backdrop-blur-md">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                    {t("page", { page: unit.page })}
                  </span>
                  <span className="h-px flex-1 bg-border" aria-hidden />
                </div>
              )}
              <Piece
                unit={unit}
                value={drafts[unit.id] ?? unit.translation}
                active={active === unit.id}
                shrunkTo={shrunk.get(unit.id)}
                justUpdated={updated.has(unit.id)}
                onFocus={() => setActive(unit.id)}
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

      <div className="border-t border-border/70 bg-background/80 px-3 py-2.5 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <p className="hidden min-w-0 truncate text-[11px] text-muted-foreground lg:block">
            <Kbd>Ctrl</Kbd> <Kbd>↵</Kbd> {t("keysRebuild")} · <Kbd>Alt</Kbd> <Kbd>↑↓</Kbd> {t("keysMove")}
            {placed && <> · {t("clickHint")}</>}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {changed.length > 0 && !busy && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setDrafts({})} className="text-muted-foreground">
                {t("discard")}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={rebuild}
              disabled={changed.length === 0 || busy}
              className={cn(
                "suliko-default-bg rounded-full px-4 text-white shadow-sm transition-all hover:opacity-90",
                changed.length > 0 && !busy && "shadow-md shadow-sky-500/20",
              )}
            >
              {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-1.5 h-4 w-4" aria-hidden />}
              {busy ? t("rebuilding") : t("rebuild")}
              {changed.length > 0 && !busy && (
                <span className="ml-2 rounded-full bg-white/25 px-1.5 text-[11px] font-semibold tabular-nums">{changed.length}</span>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1 py-px font-sans text-[10px] font-medium text-foreground/70">
      {children}
    </kbd>
  );
}

function Panel({
  title,
  closeLabel,
  onClose,
  count = null,
  children,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  /** What is waiting to be made into the PDF, beside the title. */
  count?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-background shadow-sm">
      <div className="flex items-center gap-2 px-4 py-3">
        <h2 className="min-w-0 truncate text-sm font-semibold tracking-tight">{title}</h2>
        {count && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            {count}
          </span>
        )}
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={closeLabel} className="ml-auto h-8 w-8 rounded-full">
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
  active,
  shrunkTo,
  justUpdated,
  onFocus,
  onChange,
  onUndo,
}: {
  unit: CloneUnitText;
  value: string;
  active: boolean;
  /** How small the PDF had to set it, when much smaller than the original. */
  shrunkTo?: number;
  justUpdated: boolean;
  onFocus: () => void;
  onChange: (value: string) => void;
  onUndo: () => void;
}) {
  const t = useTranslations("CloneEdit");
  const tNames = useTranslations("NameMarks");
  const parts = useMemo(() => splitMarks(value), [value]);
  const edited = value !== unit.translation;
  const original = plainText(unit.text);
  // A mark typed by hand would be taken for a style.
  // A name the translation could not read is read here as the PDF shows it, and goes back as the token.
  const setPart = (index: number, text: string) =>
    onChange(joinMarks(parts.map((p, i) => (i === index ? { ...p, text: labelToToken(text.replace(/<\/?s\d+>/g, "")) } : p))));
  const nameToFill = countNameMarks(value) > 0;

  return (
    <div
      onFocus={onFocus}
      onMouseDown={(event) => {
        // A click anywhere on the piece puts the cursor in it.
        if (!(event.target instanceof HTMLTextAreaElement) && !(event.target instanceof HTMLButtonElement)) {
          event.preventDefault();
          event.currentTarget.querySelector("textarea")?.focus();
        }
      }}
      className={cn(
        "group relative mt-1 cursor-text rounded-xl py-2.5 pl-4 pr-3 transition-colors duration-150",
        active ? "bg-sky-500/[0.06] ring-1 ring-sky-500/40" : "hover:bg-muted/50",
        justUpdated && "pdf-piece-updated",
      )}
    >
      {/* What the piece is: blue while worked on, green once changed, amber when the PDF shrank it. */}
      <span
        aria-hidden
        className={cn(
          "absolute bottom-2.5 left-1.5 top-2.5 w-[3px] rounded-full transition-colors",
          active ? "bg-sky-500" : nameToFill ? "bg-red-500" : edited ? "bg-emerald-500" : shrunkTo !== undefined ? "bg-amber-400" : "bg-transparent",
        )}
      />
      <div className="mb-1 flex items-start gap-2">
        <p className={cn("min-w-0 flex-1 break-words text-xs leading-relaxed text-muted-foreground", !active && "line-clamp-2")}>
          {original}
        </p>
        <div className="flex h-5 shrink-0 items-center gap-1">
          {nameToFill && (
            <span className="rounded-full bg-red-500/10 px-1.5 text-[10px] font-medium text-red-700 dark:text-red-300">
              {tNames("pieceBadge")}
            </span>
          )}
          {justUpdated && (
            <span className="flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
              <Check className="h-3 w-3" aria-hidden />
              {t("updated")}
            </span>
          )}
          {shrunkTo !== undefined && !justUpdated && (
            <span
              className="flex items-center gap-0.5 rounded-full bg-amber-400/15 px-1.5 text-[10px] font-medium text-amber-800 dark:text-amber-200"
              title={t("shrunk", { percent: Math.round(shrunkTo * 100) })}
            >
              <ArrowDownRight className="h-3 w-3" aria-hidden />
              {Math.round(shrunkTo * 100)}%
            </span>
          )}
          {edited && (
            <>
              <span className="sr-only">{t("edited")}</span>
              <button
                type="button"
                onClick={onUndo}
                aria-label={t("undo")}
                title={t("undo")}
                className="rounded-full p-1 text-muted-foreground opacity-70 transition hover:bg-muted hover:text-foreground hover:opacity-100"
              >
                <RotateCcw className="h-3 w-3" aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
      {parts.length === 1 ? (
        <Field
          value={tokenToLabel(parts[0].text)}
          onChange={(text) => setPart(0, text)}
          label={t("translationOf", { text: original.slice(0, 80) })}
        />
      ) : (
        <div className="space-y-0.5" title={t("partsHint")}>
          {parts.map((part, index) => (
            <div key={index} className="flex items-start gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/20" aria-hidden />
              <Field
                value={tokenToLabel(part.text)}
                onChange={(text) => setPart(index, text)}
                label={t("part", { number: index + 1, text: original.slice(0, 60) })}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Reads as text; grows with what is in it. */
function Field({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      rows={1}
      spellCheck
      className="field-sizing-content block w-full resize-none bg-transparent p-0 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
    />
  );
}
