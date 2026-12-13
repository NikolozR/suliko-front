"use client";
import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Check, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { LoadingSpinner } from "@/features/ui/components/loading";
import { Suggestion } from "../types/types.Translation";
import { wordDiff } from "../utils/wordDiff";

/** The backend's `SuggestionType`, in its order (1 = GrammarError … 9 = Accuracy). */
const CATEGORIES: Record<number, { key: string; color: string }> = {
  1: { key: "grammar", color: "#4f7cff" },
  2: { key: "syntax", color: "#2aa7c9" },
  3: { key: "style", color: "#a06bf5" },
  4: { key: "terminology", color: "#0f9d8a" },
  5: { key: "punctuation", color: "#c98a00" },
  6: { key: "formatting", color: "#8b93a7" },
  7: { key: "clarity", color: "#e0662b" },
  8: { key: "consistency", color: "#d9559b" },
  9: { key: "accuracy", color: "#e0424d" },
};

/** The backend's priority: 1 is the most important. */
const PRIORITIES: Record<number, string> = { 1: "priorityHigh", 2: "priorityMedium", 3: "priorityLow" };

interface SuggestionCardProps {
  suggestion: Suggestion;
  /** Whether the quoted text is in the document, so it can be shown there. */
  found: boolean;
  isLoading: boolean;
  isSelected: boolean;
  onAccept: () => void;
  onReject: () => void;
  onTextChange: (text: string) => void;
  /** The quote to mark in the document while the card is pointed at; null to stop. */
  onHover: (text: string | null) => void;
  /** The card was chosen: show its text in the document. */
  onReveal: () => void;
}

/**
 * One suggestion. Its parts are in a fixed order and the buttons are pinned to the bottom, so
 * Accept and Reject are in the same place on every card whatever length the texts are.
 */
export function SuggestionCard({
  suggestion: s,
  found,
  isLoading,
  isSelected,
  onAccept,
  onReject,
  onTextChange,
  onHover,
  onReveal,
}: SuggestionCardProps) {
  const t = useTranslations("SuggestionsPanel");
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const description = useRef<HTMLParagraphElement>(null);
  const diff = useMemo(() => wordDiff(s.originalText, s.suggestedText), [s.originalText, s.suggestedText]);

  const category = CATEGORIES[s.type] ?? CATEGORIES[3];
  const priority = PRIORITIES[s.priority] ? s.priority : 3;

  // "Show more" only where three lines do not hold the explanation.
  useLayoutEffect(() => {
    const element = description.current;
    if (!element || expanded) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [s.description, expanded]);

  const point = () => {
    if (found && !editing) onHover(s.originalText);
  };

  const choose = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("button, textarea")) return;
    // Text being selected to copy it is not a click on the card.
    const selection = window.getSelection();
    if (selection?.toString() && event.currentTarget.contains(selection.anchorNode)) return;
    if (found) onReveal();
  };

  return (
    // The pointer anywhere on the card is a shortcut; the keyboard uses the title button.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <article
      title={found ? t("showInText") : undefined}
      aria-current={isSelected || undefined}
      // Moving the pointer, not merely being under it: the page scrolls under a still pointer
      // when a card is chosen, and that must not mark a different card's text.
      onMouseMove={point}
      onMouseLeave={() => onHover(null)}
      onClick={choose}
      className={`animate-slideUpScale flex min-w-0 flex-col gap-2.5 rounded-xl border bg-card p-3.5 transition-colors [overflow-wrap:anywhere] hover:border-suliko-default-color/60 ${
        isSelected ? "border-suliko-default-color" : "border-border"
      } ${found ? "cursor-pointer" : ""}`}
    >
      <div className="flex items-center justify-between gap-2 whitespace-nowrap text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: category.color }} aria-hidden="true" />
          <span className="truncate">{t(`category.${category.key}`)}</span>
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {t(PRIORITIES[priority])}
          <span className="flex gap-0.5" aria-hidden="true">
            {[3, 2, 1].map((level) => (
              <span
                key={level}
                className={`h-3 w-1 rounded-sm ${level >= priority ? "" : "bg-border"}`}
                style={level >= priority ? { background: category.color } : undefined}
              />
            ))}
          </span>
        </span>
      </div>

      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground" title={s.title}>
        {found ? (
          <button
            type="button"
            onClick={onReveal}
            onFocus={point}
            onBlur={() => onHover(null)}
            className="cursor-pointer rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-suliko-default-color/50"
          >
            {s.title}
          </button>
        ) : (
          s.title
        )}
      </h3>

      {editing ? (
        <textarea
          autoFocus
          value={s.suggestedText}
          onChange={(event) => onTextChange(event.target.value)}
          aria-label={t("editPlaceholder")}
          className="min-h-24 w-full resize-y rounded-lg border border-suliko-default-color bg-background p-2.5 text-sm leading-relaxed text-foreground outline-none"
        />
      ) : (
        <div className="max-h-40 overflow-y-auto rounded-lg bg-muted/60 p-2.5 text-sm leading-relaxed text-foreground">
          {diff.map((part, index) => (
            <span key={index}>
              {index > 0 && " "}
              {part.type === "removed" ? (
                <del className="rounded-sm bg-red-500/15 px-0.5 text-red-700 dark:text-red-400">{part.text}</del>
              ) : part.type === "added" ? (
                <ins className="rounded-sm bg-green-500/15 px-0.5 font-semibold text-green-700 no-underline dark:text-green-400">
                  {part.text}
                </ins>
              ) : (
                part.text
              )}
            </span>
          ))}
        </div>
      )}

      <div>
        <p ref={description} className={`text-[13px] leading-relaxed text-muted-foreground ${expanded ? "" : "line-clamp-3"}`}>
          {s.description}
        </p>
        {(overflows || expanded) && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="mt-1 cursor-pointer text-xs font-semibold text-accent-text hover:underline"
          >
            {expanded ? t("showLess") : t("showMore")}
          </button>
        )}
      </div>

      {!found && (
        <p className="rounded-lg border border-dashed border-border px-2 py-1.5 text-xs text-muted-foreground">
          {t("notFound")}
        </p>
      )}

      <div className="mt-auto grid grid-cols-[1fr_1fr_2.5rem] gap-2">
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            onAccept();
          }}
          disabled={isLoading}
          className="suliko-default-bg flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? <LoadingSpinner size="sm" variant="primary" /> : <Check className="h-4 w-4 shrink-0" />}
          <span className="truncate">{t("accept")}</span>
        </button>
        <button
          type="button"
          onClick={onReject}
          disabled={isLoading}
          className="flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-4 w-4 shrink-0" />
          <span className="truncate">{t("reject")}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHover(null);
            setEditing((value) => !value);
          }}
          disabled={isLoading}
          title={editing ? t("save") : t("edit")}
          aria-label={editing ? t("save") : t("edit")}
          aria-pressed={editing}
          className="flex h-9 cursor-pointer items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          {editing ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
        </button>
      </div>
    </article>
  );
}
