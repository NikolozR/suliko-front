"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, Download, Loader2, Languages as LanguagesIcon } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { Link } from "@/i18n/navigation";
import { TRANSLATION_MODEL } from "@/shared/constants/translationModel";
import { useUserStore } from "@/features/auth";
import LanguageSelect from "./LanguageSelect";
import ProgressBar from "@/shared/components/ProgressBar";
import { useJobStage } from "../hooks/useJobStage";
import { computeProgress, isRunningLong } from "../utils/jobProgress";
import { estimateDurationMs } from "../utils/translationEta";
import { AuthModal, useAuthStore } from "@/features/auth";
import {
  displayFileName,
  downloadXlsx,
  isXlsxName,
  MAX_XLSX_BYTES,
  takePendingXlsx,
  translateXlsx,
  XLSX_CHARACTERS_PER_PAGE,
  XlsxError,
} from "../services/xlsxService";

/**
 * Translate an Excel workbook into another language and get the same workbook back: sheets, formats,
 * formulas and pictures stay where they were, the text cells change language. The job is the API's
 * Document/xlsx and is followed like any other translation.
 */
const XlsxTranslationPage = () => {
  const t = useTranslations("XlsxTranslation");
  const fetchUserProfile = useUserStore((s) => s.fetchUserProfileWithRetry);

  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sourceId, setSourceId] = useState(0);
  const [targetId, setTargetId] = useState(0);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [job, setJob] = useState<{ jobId: string; pages: number; fileName: string } | null>(null);
  const [downloading, setDownloading] = useState(false);

  const token = useAuthStore((s) => s.token);
  const [showAuth, setShowAuth] = useState(false);

  const status = useJobStage(job?.jobId ?? null);
  const running = uploading !== null || (!!job && status.outcome === "running");

  // The debit happens when the job starts; a failure refunds it. Either way the balance moved.
  useEffect(() => {
    if (job && status.outcome !== "running") void fetchUserProfile?.(3, 1000);
  }, [job, status.outcome, fetchUserProfile]);

  /** The file if it can be translated, otherwise says why and returns null. */
  const check = (chosen: File | null | undefined): File | null => {
    setError(null);
    setJob(null);
    if (!chosen) return null;
    if (!isXlsxName(chosen.name)) {
      setError(t("errors.unsupportedFile"));
      return null;
    }
    if (chosen.size > MAX_XLSX_BYTES) {
      setError(t("errors.tooLarge", { mb: MAX_XLSX_BYTES / (1024 * 1024) }));
      return null;
    }
    return chosen;
  };

  const pick = (chosen: File | null | undefined) => {
    const ok = check(chosen);
    if (ok) setFile(ok);
  };

  // The source language is optional: left on automatic, the API finds it from the text.
  const canStart = !!file && targetId > 0 && !running;

  const start = async (chosen: File | null = file, source: number = sourceId, target: number = targetId) => {
    if (!chosen || target <= 0 || running) return;
    if (!token) return setShowAuth(true);
    setError(null);
    setJob(null);
    setUploading(0);
    try {
      const started = await translateXlsx({
        file: chosen,
        sourceLanguageId: source,
        targetLanguageId: target,
        model: TRANSLATION_MODEL,
        instructions: notes,
        onUploadProgress: setUploading,
      });
      setJob({ jobId: started.jobId, pages: started.pageCount, fileName: chosen.name });
    } catch (err) {
      setError(err instanceof XlsxError && err.reason !== "unknown" ? t(`errors.${err.reason}`) : t("errors.unknown"));
    } finally {
      setUploading(null);
    }
  };

  // A spreadsheet chosen on the document screen arrives here with its languages and is translated at
  // once. It starts as soon as the target language is known; the page is signed in or asks to be.
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const arrived = takePendingXlsx();
    if (!arrived) return;
    const ok = check(arrived.file);
    if (!ok) return;
    setFile(ok);
    setSourceId(arrived.sourceLanguageId);
    setTargetId(arrived.targetLanguageId);
    if (arrived.targetLanguageId > 0) void start(ok, arrived.sourceLanguageId, arrived.targetLanguageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const download = async () => {
    if (!job) return;
    setDownloading(true);
    try {
      const blob = await downloadXlsx(job.jobId);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = displayFileName(job.fileName).replace(/\.xlsx$/i, "") + " - translated.xlsx";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      setError(t("errors.downloadFailed"));
    } finally {
      setDownloading(false);
    }
  };

  // Time since the job started, for the estimate and for saying so when it runs long.
  const startedAt = useRef(0);
  const highest = useRef(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (!job) {
      highest.current = 0;
      setElapsedMs(0);
      return;
    }
    startedAt.current = Date.now();
    if (status.outcome !== "running") return;
    const id = setInterval(() => setElapsedMs(Date.now() - startedAt.current), 1000);
    return () => clearInterval(id);
  }, [job, status.outcome]);

  const expectedMs = job ? estimateDurationMs(job.pages) : 0;
  const progress = computeProgress({
    stage: status.stage,
    sectionsDone: status.sectionsDone,
    sectionsTotal: status.sectionsTotal,
    elapsedMs,
    expectedMs,
  });
  // The bar only moves forward.
  highest.current = Math.max(highest.current, progress.percent);
  const runningLong = !!job && status.stage === "translating" && isRunningLong(elapsedMs, expectedMs);
  const hasSections = !!status.sectionsTotal && status.sectionsDone !== null;

  const phase =
    uploading !== null
      ? t("uploading", { percent: Math.round(uploading * 100) })
      : status.stage === "rebuilding"
        ? t("building")
        : t("translating");

  return (
    <div className="min-h-screen px-4 py-6 md:px-6 bg-suliko-main-content-bg-color">
      <div className="mx-auto max-w-3xl">
        <PageHeader icon={FileSpreadsheet} hue="blue" title={t("title")} description={t("description")} />

        <div className="rounded-xl border bg-background p-4 md:p-6 space-y-5">
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pick(e.dataTransfer.files?.[0]);
            }}
            disabled={running}
            className="w-full min-w-0 overflow-hidden rounded-lg border-2 border-dashed p-8 text-center hover:bg-muted/50 disabled:opacity-60"
          >
            <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-suliko-default-color" />
            <span className="block truncate font-medium" title={file ? displayFileName(file.name) : undefined}>
              {file ? displayFileName(file.name) : t("choose")}
            </span>
            <span className="block text-sm text-muted-foreground">{t("hint", { mb: MAX_XLSX_BYTES / (1024 * 1024) })}</span>
          </button>
          <input
            ref={input}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            data-testid="xlsx-input"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t("from")}</label>
              <LanguageSelect value={sourceId} onChange={setSourceId} detectOption={t("detect")} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t("to")}</label>
              <LanguageSelect value={targetId} onChange={setTargetId} />
            </div>
          </div>

          <div>
            <label htmlFor="xlsx-notes" className="mb-1 block text-sm font-medium">
              {t("notes")}
            </label>
            <textarea
              id="xlsx-notes"
              value={notes}
              maxLength={4000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("notesPlaceholder")}
              disabled={running}
              rows={3}
              className="w-full rounded-md border bg-background p-2 text-sm"
            />
          </div>

          <p className="text-sm text-muted-foreground">{t("price", { chars: XLSX_CHARACTERS_PER_PAGE })}</p>

          {error && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {running && (
            <div role="status" aria-live="polite" className="space-y-2">
              <p className="flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                {phase}
              </p>
              {job && (
                <>
                  <ProgressBar value={highest.current} size="md" tone="brand" label={phase} />
                  <p className="text-[13px] text-muted-foreground">
                    {runningLong
                      ? t("runningLong")
                      : hasSections
                        ? t("sectionsDone", { done: status.sectionsDone ?? 0, total: status.sectionsTotal ?? 0 })
                        : t("estimate", { minutes: Math.max(1, Math.round(expectedMs / 60_000)) })}
                  </p>
                  <p className="text-[13px] text-muted-foreground">{t("keepOpen")}</p>
                </>
              )}
            </div>
          )}

          {job && status.outcome === "failed" && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {t("failed")} {status.message}
            </p>
          )}

          {job && status.outcome === "completed" && (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              <span>{t("done", { pages: job.pages })}</span>
              <button
                type="button"
                onClick={download}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-md bg-suliko-default-color px-3 py-1.5 text-white disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {t("download")}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void start()}
              disabled={!canStart}
              className="inline-flex items-center gap-2 rounded-md bg-suliko-default-color px-4 py-2 text-white disabled:opacity-50"
            >
              <LanguagesIcon className="h-4 w-4" />
              {t("translate")}
            </button>
            <Link href="/document" className="text-sm text-muted-foreground underline">
              {t("otherDocuments")}
            </Link>
          </div>
        </div>
      </div>
      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
};

export default XlsxTranslationPage;
