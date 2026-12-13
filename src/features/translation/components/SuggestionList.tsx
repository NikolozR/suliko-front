"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suggestion } from "../types/types.Translation";
import type { Undo } from "../hooks/useSuggestionActions";
import { SuggestionCard } from "./SuggestionCard";

/** How long the offer to undo stays. */
const UNDO_MS = 8000;

interface SuggestionListProps {
  suggestions: Suggestion[];
  /** Suggestions whose quoted text is in the document. */
  foundIds: Set<string>;
  loadingId: string | null;
  selectedId: string | null;
  /** How many times a card has been chosen; a change means "take me to the text". */
  revealCount: number;
  onAccept: (id: string) => Promise<Undo | null>;
  onReject: (id: string) => Undo;
  onTextChange: (id: string, text: string) => void;
  onHover: (text: string | null) => void;
  onReveal: (id: string) => void;
  /** Shown in place of the cards when there are none. */
  children?: ReactNode;
}

/**
 * The suggestions under a translation: the cards, accepting all of them, undoing what was just
 * done, and the way back down after a card has taken the reader up to the text.
 */
export function SuggestionList({
  suggestions,
  foundIds,
  loadingId,
  selectedId,
  revealCount,
  onAccept,
  onReject,
  onTextChange,
  onHover,
  onReveal,
  children,
}: SuggestionListProps) {
  const t = useTranslations("SuggestionsPanel");
  const root = useRef<HTMLDivElement>(null);
  const [offer, setOffer] = useState<{ message: string; undo: Undo | null } | null>(null);
  const [below, setBelow] = useState(false);
  const firstReveal = useRef(revealCount);

  // Most important first; the service's own order within that.
  const ordered = [...suggestions].sort((a, b) => (a.priority || 3) - (b.priority || 3));
  const found = ordered.filter((s) => foundIds.has(s.id));
  const high = suggestions.filter((s) => s.priority === 1).length;

  useEffect(() => {
    if (!offer) return;
    const timer = window.setTimeout(() => setOffer(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [offer]);

  // After a card has been chosen: a way back, for as long as the list is out of view.
  useEffect(() => {
    const element = root.current;
    if (!element || revealCount === firstReveal.current || typeof IntersectionObserver === "undefined") return;
    let left = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        left = true;
        setBelow(true);
      } else if (left) {
        setBelow(false);
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setBelow(false);
    };
  }, [revealCount]);

  const accept = async (id: string) => {
    const undo = await onAccept(id);
    if (undo) setOffer({ message: t("accepted"), undo });
  };

  const acceptAll = async () => {
    const undos: Undo[] = [];
    for (const s of found) {
      const undo = await onAccept(s.id);
      if (undo) undos.push(undo);
    }
    if (undos.length === 0) return;
    setOffer({
      message: t("accepted"),
      // The last change is taken back first.
      undo: () => [...undos].reverse().map((undo) => undo()).every(Boolean),
    });
  };

  return (
    <div ref={root}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-accent-text md:text-base">{t("title")}</div>
          {suggestions.length > 0 && (
            <div className="text-xs text-muted-foreground">{t("count", { total: suggestions.length, high })}</div>
          )}
        </div>
        {found.length > 1 && (
          <button
            type="button"
            onClick={acceptAll}
            disabled={loadingId !== null}
            className="cursor-pointer whitespace-nowrap rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("acceptAll")}
          </button>
        )}
      </div>

      {suggestions.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {ordered.map((s) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              found={foundIds.has(s.id)}
              isLoading={loadingId === s.id}
              isSelected={selectedId === s.id}
              onAccept={() => accept(s.id)}
              onReject={() => setOffer({ message: t("rejected"), undo: onReject(s.id) })}
              onTextChange={(text) => onTextChange(s.id, text)}
              onHover={onHover}
              onReveal={() => onReveal(s.id)}
            />
          ))}
        </div>
      ) : (
        children
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex flex-col items-center gap-2 px-4 md:bottom-5">
        {below && suggestions.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setBelow(false);
              root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-lg"
          >
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
            {t("backToSuggestions")}
          </button>
        )}
        <div role="status">
          {offer && (
            <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-foreground px-5 py-2.5 text-sm text-background shadow-lg">
              {offer.message}
              {offer.undo && (
                <button
                  type="button"
                  onClick={() => {
                    // Text changed since by hand is not overwritten.
                    setOffer(offer.undo!() ? null : { message: t("undoFailed"), undo: null });
                  }}
                  className="cursor-pointer font-bold underline"
                >
                  {t("undo")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
