"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Download, Loader2, PencilLine } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/features/ui/components/ui/button";
import { ConfirmDialog } from "@/features/ui/components/ui/confirm-dialog";
import CloneTextEditor from "./CloneTextEditor";
import DocumentPreview, { PreviewScrollerContext } from "@/features/translation/components/DocumentPreview";
import { useScrollTogether } from "@/features/orders/scrollTogether";
import { SendToOrder } from "@/features/orders/components/SendToOrder";
import { generateLocalizedFilename, useTranslatedSuffix } from "@/shared/utils/filenameUtils";
import { cn } from "@/shared/lib/utils";
import { getClonedPdf, getLayoutEngineSource } from "../services/chatService";
import type { CloneReport } from "../types/types.Chat";

interface Props {
  chatId: string;
  original: File | null;
  /** What the server named the translated PDF. */
  fileName: string;
  report?: CloneReport | null;
  /** Whether the text can be corrected and the PDF made again (the API says so per translation). */
  canEdit?: boolean;
}

type Side = "original" | "translation";

/**
 * A translation made in the document's own design: the PDF that was sent beside the same PDF in
 * the other language, and what may need a person's eye. Its text can be corrected in place of the
 * original, and the PDF made again in the same design.
 */
export default function CloneResultView({ chatId, original, fileName, report: firstReport, canEdit = false }: Props) {
  const t = useTranslations("CloneResult");
  const tEdit = useTranslations("CloneEdit");
  const translatedSuffix = useTranslatedSuffix();
  const scroll = useScrollTogether();
  const [pdf, setPdf] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // A phone has room for one of them.
  const [shown, setShown] = useState<Side>("translation");
  const [report, setReport] = useState<CloneReport | null | undefined>(firstReport);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => setReport(firstReport), [firstReport]);

  // Corrections not yet made into the PDF are not lost to a closed tab without a word.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const closeEditor = () => (dirty ? setConfirmClose(true) : setEditing(false));
  const rebuilt = useCallback((next: CloneReport) => {
    setReport(next);
    setAttempt((n) => n + 1);
    setShown("translation");
  }, []);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    getClonedPdf(chatId)
      .then((blob) => {
        if (!cancelled) setPdf(new File([blob], fileName, { type: "application/pdf" }));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [chatId, fileName, attempt]);

  const buildForOrder = useCallback(
    async (_format: string, sourceName: string) => {
      const file = pdf ?? (await getClonedPdf(chatId));
      return new File([file], generateLocalizedFilename(sourceName, "pdf", translatedSuffix), {
        type: "application/pdf",
      });
    },
    [chatId, pdf, translatedSuffix],
  );

  const downloadSource = async () => {
    try {
      save(await getLayoutEngineSource(), "layout-engine-source.zip");
    } catch {
      toast.error(t("sourceFailed"));
    }
  };

  // On a phone the two lie in the same place and one is out of sight, so each keeps its position.
  const pane = "flex min-h-0 min-w-0 flex-col [grid-area:1/1] md:[grid-area:auto]";

  return (
    <>
      <SendToOrder chatId={chatId} only="pdf" build={buildForOrder} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm text-muted-foreground">{t("intro")}</p>
        <div className="flex flex-wrap gap-2">
          {canEdit && !editing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(true);
                setShown("original");
              }}
            >
              <PencilLine className="mr-1.5 h-4 w-4" aria-hidden />
              {tEdit("open")}
            </Button>
          )}
          <Button
            type="button"
            onClick={() => pdf && save(pdf, fileName)}
            disabled={!pdf}
            className="suliko-default-bg text-white hover:opacity-90"
          >
            <Download className="mr-1.5 h-4 w-4" aria-hidden />
            {t("download")}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={tEdit("discardTitle")}
        description={tEdit("discardText")}
        confirmLabel={tEdit("discardConfirm")}
        onConfirm={() => {
          setConfirmClose(false);
          setDirty(false);
          setEditing(false);
        }}
      />

      <Checks report={report} />

      <div role="tablist" aria-label={t("compare")} className="mb-3 flex gap-2 md:hidden">
        {(["original", "translation"] as const).map((side) => (
          <button
            key={side}
            type="button"
            role="tab"
            aria-selected={shown === side}
            onClick={() => setShown(side)}
            className={cn(
              "h-11 flex-1 rounded-md text-sm font-medium transition-colors",
              shown === side ? "bg-suliko-default-color text-white" : "bg-muted text-muted-foreground",
            )}
          >
            {side === "original" && editing ? tEdit("title") : t(side)}
          </button>
        ))}
      </div>

      <div className="grid h-[75dvh] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 md:h-[calc(100vh-200px)] md:min-h-[480px] md:grid-cols-2">
        <section
          aria-label={editing ? tEdit("title") : t("original")}
          className={cn(pane, shown !== "original" && "invisible md:visible")}
        >
          {!editing && <h2 className="mb-2 hidden text-sm font-semibold md:block">{t("original")}</h2>}
          <div className="min-h-0 flex-1">
            {editing ? (
              <CloneTextEditor
                chatId={chatId}
                report={report}
                onRebuilt={rebuilt}
                onDirtyChange={setDirty}
                onClose={closeEditor}
              />
            ) : original ? (
              <PreviewScrollerContext.Provider value={scroll.reportFirst}>
                <DocumentPreview file={original} trackPageCount={false} />
              </PreviewScrollerContext.Provider>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                {t("originalGone")}
              </p>
            )}
          </div>
        </section>
        <section aria-label={t("translation")} className={cn(pane, shown !== "translation" && "invisible md:visible")}>
          <h2 className="mb-2 hidden text-sm font-semibold md:block">{t("translation")}</h2>
          <div className="min-h-0 flex-1">
            {pdf ? (
              <PreviewScrollerContext.Provider value={scroll.reportSecond}>
                <DocumentPreview file={pdf} trackPageCount={false} />
              </PreviewScrollerContext.Provider>
            ) : failed ? (
              <div role="alert" className="rounded-lg border border-border p-4 text-sm">
                <p>{t("loadFailed")}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  {t("retry")}
                </Button>
              </div>
            ) : (
              <p role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {t("loading")}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Not decoration: the engine's licence asks for this offer. See micro/LICENSING.md in the API. */}
      <p className="mt-4 text-xs text-muted-foreground">
        {t("sourceNote")}{" "}
        <button type="button" onClick={downloadSource} className="underline underline-offset-2 hover:text-foreground">
          {t("sourceDownload")}
        </button>
      </p>
    </>
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Not at once: some browsers are still reading it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Nothing at all when there is nothing to look at. */
function Checks({ report }: { report?: CloneReport | null }) {
  const t = useTranslations("CloneResult");
  if (!report) return null;

  const items: { key: string; text: string; details?: string[] }[] = [];
  if (report.missing.length > 0) {
    items.push({ key: "missing", text: t("missing", { count: report.missing.length }), details: report.missing });
  }
  if (report.warnings.length > 0) {
    items.push({
      key: "small",
      text: t("small", { count: report.warnings.length }),
      details: report.warnings.map((w) =>
        t("smallItem", { page: w.page, text: w.text, percent: Math.round(w.scale * 100) }),
      ),
    });
  }
  if (report.pagesWithoutText.length > 0) {
    items.push({
      key: "pictures",
      text: t("pictures", { count: report.pagesWithoutText.length, pages: report.pagesWithoutText.join(", ") }),
    });
  }
  if (report.rotatedLines > 0) items.push({ key: "rotated", text: t("rotated", { count: report.rotatedLines }) });
  if (items.length === 0) return null;

  return (
    <section
      aria-label={t("checkTitle")}
      className="mb-4 rounded-xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-100"
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
        {t("checkTitle")}
      </h2>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item.key}>
            {item.details ? (
              <details>
                <summary className="cursor-pointer">{item.text}</summary>
                <ul className="mt-1 max-h-48 list-disc space-y-0.5 overflow-y-auto pl-8">
                  {item.details.map((detail, index) => (
                    <li key={index} className="break-words">
                      {detail}
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              item.text
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
