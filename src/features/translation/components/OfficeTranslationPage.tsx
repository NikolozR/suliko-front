"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightLeft, Check, Download, FileSpreadsheet, Languages as LanguagesIcon, Plus, Presentation, RotateCcw, X } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { Link } from "@/i18n/navigation";
import { cn } from "@/shared/lib/utils";
import { TRANSLATION_MODEL } from "@/shared/constants/translationModel";
import { useUserStore } from "@/features/auth";
import LanguageSelect from "./LanguageSelect";
import { useJobStage } from "../hooks/useJobStage";
import { computeProgress, isRunningLong } from "../utils/jobProgress";
import { estimateDurationMs } from "../utils/translationEta";
import { AuthModal, useAuthStore } from "@/features/auth";
import {
  displayFileName,
  downloadOffice,
  MAX_OFFICE_BYTES,
  OFFICE_CHARACTERS_PER_PAGE,
  OFFICE_FORMATS,
  OfficeError,
  officeKindOf,
  type OfficeKind,
  shortFileName,
  takePendingOffice,
  translateOffice,
} from "../services/officeService";

/** What differs between the two pages: the words, the icon and the little picture while it works. */
const LOOK = {
  xlsx: {
    namespace: "XlsxTranslation",
    icon: FileSpreadsheet,
    before: ["Total", "Итого", "Name", "Имя", "Price", "Цена"],
    after: ["ჯამი", "Total", "სახელი", "Name", "ფასი", "Price"],
  },
  pptx: {
    namespace: "PptxTranslation",
    icon: Presentation,
    before: ["Annual report", "Goals", "Итоги", "Next steps"],
    after: ["წლიური ანგარიში", "მიზნები", "Results", "შემდეგი ნაბიჯები"],
  },
} as const;

/**
 * Translate an Excel workbook or a PowerPoint deck into another language and get the same file back:
 * sheets, slides, formats, formulas, pictures and animations stay where they were, the text changes
 * language. The job is the API's Document/xlsx or Document/pptx and is followed like any other translation.
 */
const OfficeTranslationPage = ({ kind }: { kind: OfficeKind }) => {
  const look = LOOK[kind];
  const Icon = look.icon;
  const t = useTranslations(look.namespace);
  const fetchUserProfile = useUserStore((s) => s.fetchUserProfileWithRetry);
  const balance = useUserStore((s) => s.userProfile?.balance);

  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sourceId, setSourceId] = useState(0);
  const [targetId, setTargetId] = useState(0);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [job, setJob] = useState<{ jobId: string; pages: number; fileName: string } | null>(null);
  const [downloading, setDownloading] = useState(false);

  const token = useAuthStore((s) => s.token);
  const [showAuth, setShowAuth] = useState(false);

  const status = useJobStage(job?.jobId ?? null);
  const reset = () => {
    setJob(null);
    setFile(null);
    setError(null);
  };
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
    if (officeKindOf(chosen.name) !== kind) {
      setError(t("errors.unsupportedFile"));
      return null;
    }
    if (chosen.size > MAX_OFFICE_BYTES) {
      setError(t("errors.tooLarge", { mb: MAX_OFFICE_BYTES / (1024 * 1024) }));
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
      const started = await translateOffice(kind, {
        file: chosen,
        sourceLanguageId: source,
        targetLanguageId: target,
        model: TRANSLATION_MODEL,
        instructions: notes,
        onUploadProgress: setUploading,
      });
      setJob({ jobId: started.jobId, pages: started.pageCount, fileName: chosen.name });
    } catch (err) {
      setError(err instanceof OfficeError && err.reason !== "unknown" ? t(`errors.${err.reason}`) : t("errors.unknown"));
    } finally {
      setUploading(null);
    }
  };

  // A file chosen on the document screen arrives here with the languages picked there. It is
  // only filled in: the person may want other languages, so it starts when they press Translate.
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const arrived = takePendingOffice(kind);
    if (!arrived) return;
    const ok = check(arrived.file);
    if (!ok) return;
    setFile(ok);
    setSourceId(arrived.sourceLanguageId);
    setTargetId(arrived.targetLanguageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const download = async () => {
    if (!job) return;
    setDownloading(true);
    try {
      const blob = await downloadOffice(job.jobId);
      const { extension } = OFFICE_FORMATS[kind];
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = displayFileName(job.fileName).replace(/\.(xlsx|pptx)$/i, "") + ` - translated${extension}`;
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

  const swap = () => {
    if (sourceId === 0) return;
    setSourceId(targetId);
    setTargetId(sourceId);
  };

  const done = !!job && status.outcome === "completed";
  const failed = !!job && status.outcome === "failed";
  const busy = running && !done && !failed;

  // analyzing -> translating -> restoring formatting -> preparing the file
  const stageIndex =
    uploading !== null || !status.stage || status.stage === "queued"
      ? 0
      : status.stage === "translating" || status.stage === "verifying"
        ? 1
        : status.stage === "rebuilding"
          ? 2
          : 3;
  const stages = [t("stages.analyze"), t("stages.translate"), t("stages.format"), t("stages.build")];
  const barPercent = uploading !== null ? Math.round(uploading * 100) : Math.round(highest.current);
  const detail =
    uploading !== null
      ? t("uploading", { percent: Math.round(uploading * 100) })
      : runningLong
        ? t("runningLong")
        : hasSections
          ? t("sectionsDone", { done: status.sectionsDone ?? 0, total: status.sectionsTotal ?? 0 })
          : t("estimate", { minutes: Math.max(1, Math.round(expectedMs / 60_000)) });

  const sizeLabel = (bytes: number) =>
    bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return (
    <div className="min-h-screen px-4 py-6 md:px-6 bg-suliko-main-content-bg-color">
      <div className="mx-auto max-w-xl">
        <PageHeader icon={Icon} hue="blue" title={t("title")} description={t("description")} />

        <div className="rounded-2xl border border-border/60 bg-background p-5 shadow-sm md:p-7">
          {busy ? (
            <div role="status" aria-live="polite" className="space-y-6">
              {kind === "pptx" ? (
                <div className="xlsx-sheet pptx-slide" aria-hidden="true">
                  {look.before.map((word, i) => (
                    <span key={i} className={cn("xlsx-cell", i === 0 ? "pptx-title" : "pptx-bullet")} style={{ ["--i" as string]: i }}>
                      <span className="xlsx-cell-a">{word}</span>
                      <span className="xlsx-cell-b">{look.after[i]}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="xlsx-sheet" aria-hidden="true">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span key={i} className="xlsx-cell" style={{ ["--i" as string]: i }}>
                      <span className="xlsx-cell-a">{look.before[i % 6]}</span>
                      <span className="xlsx-cell-b">{look.after[i % 6]}</span>
                    </span>
                  ))}
                </div>
              )}

              <ol className="space-y-2.5">
                {stages.map((label, i) => (
                  <li
                    key={label}
                    aria-current={i === stageIndex ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-3 text-sm transition-colors",
                      i < stageIndex ? "text-muted-foreground" : i === stageIndex ? "font-medium text-foreground" : "text-muted-foreground/50"
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-full",
                        i < stageIndex && "bg-emerald-600 text-white",
                        i === stageIndex && "xlsx-pulse bg-suliko-default-color",
                        i > stageIndex && "border border-current"
                      )}
                    >
                      {i < stageIndex && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>

              <div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={barPercent}
                  aria-label={stages[stageIndex]}
                >
                  <div className="xlsx-bar h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.max(4, barPercent)}%` }} />
                </div>
                <p className="mt-2 flex justify-between gap-3 text-xs text-muted-foreground">
                  <span>{detail}</span>
                  <span className="tabular-nums">{barPercent}%</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground/70">{t("keepOpen")}</p>
              </div>
            </div>
          ) : done ? (
            <div role="status" className="space-y-5 text-center">
              <div className="xlsx-pop mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-600/15 text-emerald-500">
                <Check className="h-7 w-7" strokeWidth={2.5} />
              </div>
              <div>
                <p className="font-medium" title={displayFileName(job.fileName)}>
                  {shortFileName(displayFileName(job.fileName), 32)}
                </p>
                <p className="text-sm text-muted-foreground">{t("done", { pages: job.pages })}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={download}
                  disabled={downloading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {t("download")}
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-5 py-2.5 font-medium transition-colors hover:bg-muted/60"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("translateAnother")}
                </button>
              </div>
              {error && (
                <p role="alert" className="text-sm text-red-500">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {file ? (
                <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 p-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-600/15 text-emerald-500">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium" title={displayFileName(file.name)}>
                      {shortFileName(displayFileName(file.name))}
                    </span>
                    <span className="block text-xs text-muted-foreground">{sizeLabel(file.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    aria-label={t("remove")}
                    className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    pick(e.dataTransfer.files?.[0]);
                  }}
                  className="group w-full rounded-xl border border-dashed border-border p-9 text-center transition-colors hover:border-suliko-default-color/60 hover:bg-muted/30"
                >
                  <Icon className="mx-auto mb-2 h-8 w-8 text-muted-foreground transition-colors group-hover:text-suliko-default-color" />
                  <span className="block text-sm font-medium">{t("choose")}</span>
                  <span className="block text-xs text-muted-foreground">{t("hint", { mb: MAX_OFFICE_BYTES / (1024 * 1024) })}</span>
                </button>
              )}
              <input
                ref={input}
                type="file"
                accept={OFFICE_FORMATS[kind].accept}
                className="hidden"
                data-testid={`${kind}-input`}
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div className="min-w-0">
                  <span className="mb-1 block text-xs text-muted-foreground">{t("from")}</span>
                  <LanguageSelect value={sourceId} onChange={setSourceId} detectOption={t("detect")} />
                </div>
                <button
                  type="button"
                  onClick={swap}
                  disabled={sourceId === 0}
                  aria-label={t("swap")}
                  className="mb-0.5 grid h-10 w-10 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <span className="mb-1 block text-xs text-muted-foreground">{t("to")}</span>
                  <LanguageSelect value={targetId} onChange={setTargetId} />
                </div>
              </div>

              {showNotes ? (
                <textarea
                  id={`${kind}-notes`}
                  autoFocus
                  value={notes}
                  maxLength={4000}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("notesPlaceholder")}
                  aria-label={t("notes")}
                  rows={2}
                  className="w-full rounded-xl border bg-background p-3 text-sm"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("notes")}
                </button>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                  {error}
                </p>
              )}
              {failed && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                  {t("failed")} {status.message}
                </p>
              )}

              <button
                type="button"
                onClick={() => void start()}
                disabled={!canStart}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-suliko-default-color px-4 py-3 font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:opacity-40"
              >
                <LanguagesIcon className="h-4 w-4" />
                {t("translate")}
              </button>

              <p className="text-center text-xs text-muted-foreground">
                {t("price", { chars: OFFICE_CHARACTERS_PER_PAGE })}
                {typeof balance === "number" && <> · {t("balance", { n: balance })}</>}
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 text-center">
          <Link href="/document" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            {t("otherDocuments")}
          </Link>
        </p>
      </div>
      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
};

export default OfficeTranslationPage;
