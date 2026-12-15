"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BookmarkPlus, Check, Loader2, RotateCcw, X } from "lucide-react";
import toast from "react-hot-toast";
import { saveToLibrary } from "@/features/library/libraryService";
import { Button } from "@/features/ui/components/ui/button";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { sentencesOf } from "../utils/sentences";
import { SentencePairsFailure, findOriginals, type SentencePairsError } from "../services/sentencePairsService";

interface Pair {
  original: string;
  /** What the document says now. */
  translation: string;
  draft: string;
  state: "idle" | "updated" | "not_found";
  saved?: boolean;
}

interface Props {
  chatId: string;
  /** The translation's language: saving to the library needs it. */
  targetLanguageId?: number;
  /** The translation as the editor has it now. */
  getHtml: () => string;
  /** Puts the corrected sentence in the document; false when it is not found there. */
  apply: (find: string, replacement: string) => boolean;
  onClose: () => void;
}

/**
 * "Sentence by sentence" for a document translation, as Same design's piece editor: each sentence
 * of the translation under the passage of the original it translates. A correction goes into the
 * document when the field is left.
 */
export default function SentencePairsPanel({ chatId, targetLanguageId, getHtml, apply, onClose }: Props) {
  const t = useTranslations("SentencePairs");
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [error, setError] = useState<SentencePairsError | "empty" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const getHtmlRef = useRef(getHtml);
  getHtmlRef.current = getHtml;

  useEffect(() => {
    const controller = new AbortController();
    setPairs(null);
    setError(null);
    const sentences = sentencesOf(getHtmlRef.current());
    if (sentences.length === 0) {
      setError("empty");
      return;
    }
    findOriginals(chatId, sentences, controller.signal)
      .then((originals) =>
        setPairs(sentences.map((s, i) => ({ original: originals[i], translation: s, draft: s, state: "idle" }))),
      )
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof SentencePairsFailure ? err.code : "failed");
      });
    return () => controller.abort();
  }, [chatId, attempt]);

  const update = (index: number, change: Partial<Pair>) =>
    setPairs((now) => (now ? now.map((p, i) => (i === index ? { ...p, ...change } : p)) : now));

  const commit = useCallback(
    (index: number) => {
      const pair = pairs?.[index];
      if (!pair) return;
      const draft = pair.draft.trim();
      if (!draft || draft === pair.translation) {
        if (!draft) update(index, { draft: pair.translation });
        return;
      }
      if (apply(pair.translation, draft)) update(index, { translation: draft, draft, state: "updated" });
      else update(index, { state: "not_found" });
    },
    [pairs, apply],
  );

  const keep = async (index: number) => {
    const pair = pairs?.[index];
    if (!pair || !targetLanguageId || !pair.original) return;
    try {
      await saveToLibrary(targetLanguageId, pair.original, pair.draft);
      update(index, { saved: true });
      toast.success(t("savedToLibrary"));
    } catch {
      toast.error(t("saveToLibraryFailed"));
    }
  };

  return (
    <section
      aria-label={t("title")}
      className="absolute inset-0 z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-background shadow-sm"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{t("title")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {pairs ? t("count", { count: pairs.length }) + " · " : ""}
            {t("hint")}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose} aria-label={t("close")} title={t("close")}>
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {error ? (
          <div role="alert" className="space-y-3 p-3 text-sm">
            <p>{t(`error.${error}`)}</p>
            {(error === "failed" || error === "rate_limited") && (
              <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                {t("retry")}
              </Button>
            )}
          </div>
        ) : !pairs ? (
          <div className="space-y-4 p-3" aria-busy="true">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t("loading")}
            </p>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <ol className="space-y-1">
            {pairs.map((pair, index) => {
              const edited = pair.draft !== pair.translation;
              return (
                <li
                  key={index}
                  className={cn(
                    "group relative rounded-xl py-2.5 pl-4 pr-3 transition-colors focus-within:bg-sky-500/[0.06] focus-within:ring-1 focus-within:ring-sky-500/40 hover:bg-muted/50",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute bottom-2.5 left-1.5 top-2.5 w-[3px] rounded-full",
                      pair.state === "not_found" ? "bg-amber-400" : pair.state === "updated" ? "bg-emerald-500" : "bg-transparent",
                    )}
                  />
                  <div className="mb-1 flex items-start gap-2">
                    <p className={cn("min-w-0 flex-1 break-words text-xs leading-relaxed", pair.original ? "text-muted-foreground" : "italic text-muted-foreground/70")}>
                      {pair.original || t("noOriginal")}
                    </p>
                    <div className="flex h-5 shrink-0 items-center gap-1">
                      {pair.state === "updated" && !edited && (
                        <span className="flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden />
                          {t("updated")}
                        </span>
                      )}
                      {targetLanguageId && pair.original && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => keep(index)}
                          aria-label={t("saveToLibrary")}
                          title={pair.saved ? t("savedToLibrary") : t("saveToLibrary")}
                          className={cn(
                            "rounded-full p-1 hover:bg-muted",
                            pair.saved ? "text-emerald-600" : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {pair.saved ? <Check className="h-3 w-3" aria-hidden /> : <BookmarkPlus className="h-3 w-3" aria-hidden />}
                        </button>
                      )}
                      {edited && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => update(index, { draft: pair.translation, state: "idle" })}
                          aria-label={t("undo")}
                          title={t("undo")}
                          className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden />
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    value={pair.draft}
                    onChange={(e) => update(index, { draft: e.target.value, state: "idle" })}
                    onBlur={() => commit(index)}
                    aria-label={t("translationOf", { text: (pair.original || pair.translation).slice(0, 80) })}
                    rows={1}
                    spellCheck
                    className="field-sizing-content block w-full resize-none bg-transparent p-0 text-[15px] leading-relaxed text-foreground outline-none"
                  />
                  {pair.state === "not_found" && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{t("notFound")}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
