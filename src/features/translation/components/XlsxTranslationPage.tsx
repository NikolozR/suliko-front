"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, Download, Loader2, Languages as LanguagesIcon } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { Link } from "@/i18n/navigation";
import { TRANSLATION_MODEL } from "@/shared/constants/translationModel";
import { useUserStore } from "@/features/auth";
import LanguageSelect from "./LanguageSelect";
import { useJobStage } from "../hooks/useJobStage";
import {
  downloadXlsx,
  isXlsxName,
  MAX_XLSX_BYTES,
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

  const status = useJobStage(job?.jobId ?? null);
  const running = uploading !== null || (!!job && status.outcome === "running");

  // The debit happens when the job starts; a failure refunds it. Either way the balance moved.
  useEffect(() => {
    if (job && status.outcome !== "running") void fetchUserProfile?.(3, 1000);
  }, [job, status.outcome, fetchUserProfile]);

  const pick = (chosen: File | null | undefined) => {
    setError(null);
    setJob(null);
    if (!chosen) return;
    if (!isXlsxName(chosen.name)) return setError(t("errors.unsupportedFile"));
    if (chosen.size > MAX_XLSX_BYTES) return setError(t("errors.tooLarge", { mb: MAX_XLSX_BYTES / (1024 * 1024) }));
    setFile(chosen);
  };

  const canStart = !!file && sourceId > 0 && targetId > 0 && !running;

  const start = async () => {
    if (!file || !canStart) return;
    setError(null);
    setJob(null);
    setUploading(0);
    try {
      const started = await translateXlsx({
        file,
        sourceLanguageId: sourceId,
        targetLanguageId: targetId,
        model: TRANSLATION_MODEL,
        instructions: notes,
        onUploadProgress: setUploading,
      });
      setJob({ jobId: started.jobId, pages: started.pageCount, fileName: file.name });
    } catch (err) {
      setError(err instanceof XlsxError && err.reason !== "unknown" ? t(`errors.${err.reason}`) : t("errors.unknown"));
    } finally {
      setUploading(null);
    }
  };

  const download = async () => {
    if (!job) return;
    setDownloading(true);
    try {
      const blob = await downloadXlsx(job.jobId);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = job.fileName.replace(/\.xlsx$/i, "") + " - translated.xlsx";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      setError(t("errors.downloadFailed"));
    } finally {
      setDownloading(false);
    }
  };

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
            className="w-full rounded-lg border-2 border-dashed p-8 text-center hover:bg-muted/50 disabled:opacity-60"
          >
            <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-suliko-default-color" />
            <span className="block font-medium">{file ? file.name : t("choose")}</span>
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
              <LanguageSelect value={sourceId} onChange={setSourceId} />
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
            <p className="flex items-center gap-2 text-sm" role="status">
              <Loader2 className="h-4 w-4 animate-spin" />
              {phase}
            </p>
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
              onClick={start}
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
    </div>
  );
};

export default XlsxTranslationPage;
