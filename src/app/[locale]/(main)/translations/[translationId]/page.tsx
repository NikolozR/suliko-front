"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getChatById,
  getSingleChatHistoryOriginalFile,
} from "@/features/chatHistory";
import type { ChatDetailed } from "@/features/chatHistory";
import { settingUpChatSuggestions } from "@/features/chatHistory/utils/settingUpSuggestions";
import { getStatus, getResult } from "@/features/translation/services/jobService";
import type { AutoFix, JobStage, VerificationSummary } from "@/features/translation/types/types.Translation";
import TranslationStageList from "@/features/translation/components/TranslationStageList";
import BackupModelNote from "@/features/translation/components/BackupModelNote";
import { useUserStore } from "@/features/auth/store/userStore";
import { useTranslations } from "next-intl";
import { Card } from "@/features/ui/components/ui/card";
import { ArrowLeft, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/features/ui/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { Skeleton } from "@/features/ui/components/ui/skeleton";

import { useParams } from "next/navigation";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useChatEditingStore } from "@/features/chatHistory/store/chatEditingStore";
import { useChatSuggestionsStore } from "@/features/chatHistory/store/chatSuggestionsStore";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import { AssignToProjectBanner } from "@/features/projects/components/AssignToProjectBanner";
import ChatTranslationResultView from "@/features/chatHistory/components/ChatTranslationResultView";
import CloneResultView from "@/features/chatHistory/components/CloneResultView";
import AutoFixesPanel from "@/features/chatHistory/components/AutoFixesPanel";
import ProgressBar from "@/shared/components/ProgressBar";
import { PROGRESS_MESSAGE_KEYS } from "@/features/translation/hooks/useDocumentLoadingProgress";
import {
  estimateCost,
  estimateDurationMs,
  estimateMinutes,
  recordTranslationDuration,
} from "@/features/translation/utils/translationEta";

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getDisplayStatus(status: string): string {
  const map: Record<string, string> = {
    Completed: "Completed",
    InProgress: "Processing",
    Failed: "Failed",
    Queued: "Queued",
    Processing: "Processing",
  };
  return map[status] ?? status;
}

const TIP_KEYS = ["tip1", "tip2", "tip3", "tip4", "tip5", "tip6"] as const;

const STAGE_LABELS_EN = ["Uploading", "Queued", "Analyzing", "Translating", "Finalizing"];

/**
 * Ceiling for the simulated curve. Only a real "Completed" from the backend is
 * allowed to reach 100 — a simulation must never claim the job is done.
 */
const MAX_SIMULATED_PROGRESS = 95;
/**
 * Decay constant for the simulated curve. Chosen so the bar reads ~85% at the
 * estimated finish time and then keeps inching toward the ceiling instead of
 * flatlining: a bar that stops moving entirely reads as "hung", which was the
 * single most misleading thing about the old fixed-increment schedule.
 */
const PROGRESS_DECAY = 2.2;

/**
 * One number drives the bar, the status message and the stage chips.
 *
 * These used to run off two unrelated clocks — the message advanced on a fixed
 * 15s-per-step schedule while the bar climbed on its own increment ladder — so
 * the page could say "Finalizing…" while the chips said "Analyzing" and the bar
 * read 40%.
 */
function getSimulatedProgress(elapsedMs: number, expectedMs: number): number {
  if (expectedMs <= 0) return 0;
  const fraction = Math.max(0, elapsedMs / expectedMs);
  return MAX_SIMULATED_PROGRESS * (1 - Math.exp(-PROGRESS_DECAY * fraction));
}

export default function TranslationDetailPage() {
  const {
    translatedMarkdown,
    setTranslatedMarkdownWithoutZoomReset,
    setJobId,
    setChatId,
    reset: resetChatEditingStore,
  } = useChatEditingStore();
  const { reset: resetChatSuggestionsStore, setHasGeneratedMore, setSuggestions } =
    useChatSuggestionsStore();
  const { fetchUserProfileWithRetry } = useUserStore();
  const [chat, setChat] = useState<ChatDetailed | null>(null);
  // Kept apart from `chat`: replacing that object re-runs hydration, which resets the editor.
  const [autoFixes, setAutoFixes] = useState<AutoFix[]>([]);
  const [verification, setVerification] = useState<VerificationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [reconstructedFile, setReconstructedFile] = useState<File | null>(null);
  const [isSuggestionsLoading, setIsSuggestionsLoading] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [liveStatus, setLiveStatus] = useState<string>("");
  /** Real progress from the backend. Overrides the simulation upward, never down. */
  const [backendProgress, setBackendProgress] = useState(0);
  /**
   * Named stage from the backend. Null on jobs created before it began
   * reporting one, in which case the progress number is all there is.
   */
  const [jobStage, setJobStage] = useState<JobStage | null>(null);
  const t = useTranslations("Translation");
  const tA = useTranslations("A11y");
  const tProgress = useTranslations("DocumentTranslationCard.progress");
  const tOverlay = useTranslations("TranslationLoadingOverlay");
  const router = useRouter();
  const params = useParams();

  const translationId = Array.isArray(params.translationId) ? params.translationId[0] : params.translationId;

  const chatRef = useRef<ChatDetailed | null>(null);
  chatRef.current = chat;
  const mountTimeRef = useRef(Date.now());
  const pollCancelledRef = useRef(false);
  const isTerminalRef = useRef(false);
  const hasHydratedRef = useRef(false);
  /**
   * Only true once we've seen this job actually running. Opening an already-
   * finished translation would otherwise report its entire idle age as the
   * translation duration and poison the learned estimate.
   */
  const observedInProgressRef = useRef(false);

  // Reset stores when switching translations
  useEffect(() => {
    if (!translationId) return;
    setChat(null);
    setReconstructedFile(null);
    setElapsedMs(0);
    setHydrated(false);
    setLiveStatus("");
    setBackendProgress(0);
    setTipIndex(0);
    mountTimeRef.current = Date.now();
    pollCancelledRef.current = false;
    isTerminalRef.current = false;
    hasHydratedRef.current = false;
    observedInProgressRef.current = false;
    resetChatEditingStore();
    resetChatSuggestionsStore();
  }, [translationId, resetChatEditingStore, resetChatSuggestionsStore]);

  // Fetch chat with retry (backend may not have the record ready yet)
  useEffect(() => {
    if (!translationId) return;
    let cancelled = false;
    let retries = 0;

    const fetchWithRetry = async () => {
      while (!cancelled && retries < 10) {
        try {
          const response = await getChatById(translationId);
          if (cancelled) return;
          const data = response.data;
          setChat(data);
          setAutoFixes(data.translationResult?.autoFixes ?? []);
          setVerification(data.translationResult?.verification ?? null);
          chatRef.current = data;
          setError(null);
          setLiveStatus(data.status);

          const createdAt = new Date(data.createdAt).getTime();
          if (Number.isFinite(createdAt)) {
            mountTimeRef.current = createdAt;
            setElapsedMs(Math.max(0, Date.now() - createdAt));
          }
          setLoading(false);
          return;
        } catch (err) {
          retries++;
          if (retries >= 10) {
            if (!cancelled) {
              setError(err instanceof Error ? err.message : "Failed to load translation");
              setLoading(false);
            }
            return;
          }
          await new Promise((r) => setTimeout(r, Math.min(retries * 1000, 3000)));
        }
      }
    };

    fetchWithRetry();
    return () => { cancelled = true; };
  }, [translationId]);

  /**
   * The page's single clock. Everything the user sees while waiting — the
   * elapsed timer, the progress bar, the status message and the stage chips —
   * is derived from this one value, so they can no longer disagree.
   *
   * Recomputed from the job's start time rather than incremented, so a
   * backgrounded tab (where browsers throttle timers) still shows the truth on
   * return.
   */
  useEffect(() => {
    if (!translationId) return;
    const id = setInterval(() => {
      if (isTerminalRef.current) return;
      setElapsedMs(Math.max(0, Date.now() - mountTimeRef.current));
    }, 500);
    return () => clearInterval(id);
  }, [translationId]);

  // Tip rotation: every 10s
  useEffect(() => {
    if (!translationId) return;
    const id = setInterval(() => {
      if (isTerminalRef.current) return;
      setTipIndex((prev) => (prev + 1) % TIP_KEYS.length);
    }, 10000);
    return () => clearInterval(id);
  }, [translationId]);

  // Completion handler
  const handleCompleted = useCallback(async (jobId: string, chatId: string) => {
    isTerminalRef.current = true;
    setBackendProgress(100);
    setLiveStatus("Completed");

    // Feed the real duration back into the estimator, so this user's next
    // document gets an ETA based on what their documents actually take.
    const pages = chatRef.current?.pageCount ?? 0;
    if (observedInProgressRef.current && pages > 0) {
      recordTranslationDuration(pages, Date.now() - mountTimeRef.current);
    }

    await fetchUserProfileWithRetry(3, 1000);
    try {
      const resultBlob = (await getResult(jobId)) as Blob;
      // Made in the document's own design: the result is a PDF, and what is shown comes with the chat.
      if (resultBlob.type === "application/pdf") {
        const { data } = await getChatById(chatId);
        setChat({ ...data, status: "Completed" });
        return;
      }
      const text = await resultBlob.text();
      setTranslatedMarkdownWithoutZoomReset(text);
      setJobId(jobId);
      setChatId(chatId);
      // The chat loaded while the job ran, before the verification pass recorded its fixes.
      getChatById(chatId)
        .then((res) => {
          setAutoFixes(res.data.translationResult?.autoFixes ?? []);
          setVerification(res.data.translationResult?.verification ?? null);
        })
        .catch(() => {});
    } catch {
      try {
        const res = await getChatById(chatId);
        if (res.data.translationResult?.translatedContent) {
          setTranslatedMarkdownWithoutZoomReset(res.data.translationResult.translatedContent);
        }
      } catch { /* ignore */ }
    }
    setChat((prev) => (prev ? { ...prev, status: "Completed" } : null));
  }, [fetchUserProfileWithRetry, setChatId, setJobId, setTranslatedMarkdownWithoutZoomReset]);

  // Polling: uses refs to avoid dependency loops
  useEffect(() => {
    if (!translationId) return;
    pollCancelledRef.current = false;

    const poll = async () => {
      if (pollCancelledRef.current) return;
      const currentChat = chatRef.current;

      if (!currentChat?.jobId) {
        if (!pollCancelledRef.current) setTimeout(poll, 2000);
        return;
      }

      if (currentChat.status === "Completed" || currentChat.status === "Failed") {
        // Nothing left to poll, but the balance still has to be re-read: the page
        // is now commonly reached after the job has already finished, and this
        // early return skips handleCompleted, which is what used to do it.
        void fetchUserProfileWithRetry(3, 1000);
        return;
      }

      try {
        const statusResult = await getStatus(currentChat.jobId);
        if (pollCancelledRef.current) return;

        if (statusResult.status === "Completed") {
          await handleCompleted(currentChat.jobId, currentChat.chatId);
          return;
        }

        if (statusResult.status === "Failed") {
          isTerminalRef.current = true;
          setChat((prev) => prev ? { ...prev, status: "Failed" } : null);
          setLiveStatus("Failed");
          setError(statusResult.message || "Translation failed. Please try again.");
          return;
        }

        // We've now seen the job genuinely running, so its duration is a valid
        // sample for the estimator when it finishes.
        observedInProgressRef.current = true;
        setLiveStatus(statusResult.status);
        // Prefer the server's own stage over inferring one from 10/25/80.
        if (statusResult.stage) setJobStage(statusResult.stage);
        if (statusResult.progress > 0) {
          setBackendProgress((prev) => Math.max(prev, statusResult.progress));
        }
        if (!pollCancelledRef.current) setTimeout(poll, 3000);
      } catch {
        if (!pollCancelledRef.current) setTimeout(poll, 5000);
      }
    };

    const initialDelay = setTimeout(poll, 1000);
    return () => {
      pollCancelledRef.current = true;
      clearTimeout(initialDelay);
    };
  }, [translationId, handleCompleted, fetchUserProfileWithRetry]);

  // Hydrate when we have translation result
  useEffect(() => {
    if (!chat || chat.chatId !== translationId) return;
    if (hasHydratedRef.current) return;
    const hasContent = translatedMarkdown || chat.translationResult?.translatedContent;
    if (!hasContent) return;

    hasHydratedRef.current = true;
    const content = translatedMarkdown || chat.translationResult?.translatedContent || "";
    resetChatEditingStore();
    resetChatSuggestionsStore();
    setTranslatedMarkdownWithoutZoomReset(content);
    setJobId(chat.jobId || "");
    setChatId(chat.chatId || "");

    (async () => {
      // 1. Try fetching original file from backend (works for FormData-based translations)
      try {
        const blobOrFile = await getSingleChatHistoryOriginalFile(chat.chatId);
        const isFile = typeof (blobOrFile as File).name === "string";
        const file = isFile
          ? (blobOrFile as File)
          : new File(
              [blobOrFile as Blob],
              chat.originalFileName || "original",
              { type: (blobOrFile as Blob).type || "application/octet-stream" }
            );
        setReconstructedFile(file);
        setHydrated(true);
        return;
      } catch { /* 404 expected for URI-based translations — continue to fallbacks */ }

      // 2. Try Zustand store (works in the same browser session, immediately after redirect)
      try {
        const storeState = useDocumentTranslationStore.getState();
        if (storeState.chatId === chat.chatId && storeState.currentFile?.[0]) {
          setReconstructedFile(storeState.currentFile[0]);
          setHydrated(true);
          return;
        }
      } catch { /* ignore */ }

      // 3. Try IndexedDB (persists across page refreshes)
      try {
        if (typeof window !== 'undefined' && 'indexedDB' in window) {
          const { getOriginalFileForChat } = await import("@/shared/utils/fileStorage");
          const storedFile = await getOriginalFileForChat(chat.chatId);
          if (storedFile) {
            setReconstructedFile(storedFile);
            setHydrated(true);
            return;
          }
        }
      } catch { /* ignore */ }

      // 4. Final fallback: use translationResult.fileData only for binary formats
      try {
        const { fileData, fileName, contentType } = chat.translationResult || {};
        // Only reconstruct the original document preview for binary formats (PDF, DOCX).
        // Text/markdown is the translated output, not the original — the viewer can't render it.
        const isBinaryPreviewable = contentType && !contentType.startsWith("text/");
        if (fileData && fileName && contentType && isBinaryPreviewable) {
          const byteString = atob(fileData);
          const arrayBuffer = new ArrayBuffer(byteString.length);
          const uint8Array = new Uint8Array(arrayBuffer);
          for (let i = 0; i < byteString.length; i++) {
            uint8Array[i] = byteString.charCodeAt(i);
          }
          const blob = new Blob([uint8Array], { type: contentType });
          const file = new (window.File || File)([blob], fileName, { type: contentType });
          setReconstructedFile(file);
        } else {
          setReconstructedFile(null);
        }
      } catch {
        setReconstructedFile(null);
      }
      setHydrated(true);
    })();

    (async () => {
      // The review works on editable text; a cloned PDF has none.
      if (!chat.jobId || chat.translationResult?.hasClonedPdf) return;
      try {
        setIsSuggestionsLoading(true);
        const fetchResult = await settingUpChatSuggestions(chat.jobId);
        if (fetchResult === "success") {
          setHasGeneratedMore(true);
          return;
        }
        // Reviewed already and nothing to improve: nothing to start.
        if (fetchResult === "nothing") {
          setHasGeneratedMore(true);
          return;
        }
        // An older translation: its review job has expired. A new review is a model call,
        // so it starts when the person asks for it (the panel's button), not on every visit.
        if (fetchResult === "not_found") return;
        // Suggestions not ready — trigger generation then poll
        let pollJobId = chat.jobId;
        try {
          const { regenerateSuggestions } = await import(
            "@/features/translation/services/suggestionsService"
          );
          const { useChatEditingStore } = await import(
            "@/features/chatHistory/store/chatEditingStore"
          );
          const { uiOutputLanguageId } = await import(
            "@/features/translation/utils/outputLanguage"
          );
          // The backend reads the translation's language from the chat;
          // this store value is a placeholder that is never set.
          const targetLanguageId =
            useChatEditingStore.getState().currentTargetLanguageId || 1;
          const started = await regenerateSuggestions({
            jobId: chat.jobId,
            chatId: chat.chatId,
            targetLanguageId,
            outputLanguageId: uiOutputLanguageId(),
          });
          pollJobId = started.jobId;
        } catch {
          // might already be generating — continue polling
        }
        await settingUpChatSuggestions(pollJobId, { waitForNew: true });
        setHasGeneratedMore(true);
      } catch {
        setSuggestions([]);
      } finally {
        setIsSuggestionsLoading(false);
      }
    })();
  }, [
    translationId, chat, translatedMarkdown,
    resetChatEditingStore, resetChatSuggestionsStore,
    setChatId, setHasGeneratedMore, setJobId, setSuggestions,
    setTranslatedMarkdownWithoutZoomReset,
  ]);

  

  // --- Derived state for rendering ---
  // Every value below comes from `elapsedMs` and `expectedDurationMs`, so the
  // bar, the message and the stage chips are always telling the same story.
  const pageCountNum = chat?.pageCount ?? 0;
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const expectedDurationMs = estimateDurationMs(pageCountNum);
  const elapsedFraction = expectedDurationMs > 0 ? elapsedMs / expectedDurationMs : 0;
  const isOverdue = elapsedFraction >= 1;

  const displayProgress = Math.min(
    100,
    Math.max(getSimulatedProgress(elapsedMs, expectedDurationMs), backendProgress)
  );

  /**
   * Queued jobs have no meaningful position to report, so show a shimmer rather
   * than a number that is pure guesswork.
   */
  const isIndeterminate =
    // A named stage means we know *what* is happening but not how far through
    // it is — the backend's 10/25/80 are checkpoints and everything between
    // them was a simulated curve. Naming the stage and leaving the bar
    // indeterminate is the honest pairing; inventing a percentage next to a
    // real stage label would be worse than either alone.
    jobStage !== null ||
    (backendProgress === 0 && (liveStatus === "Queued" || elapsedMs === 0));

  /**
   * Remaining time, the single thing people actually want during a multi-minute
   * wait. This is what the learned estimate is for — the page previously only
   * showed elapsed time plus a static figure buried in the metadata grid.
   */
  const remainingMinutes = Math.max(
    1,
    Math.ceil((expectedDurationMs - elapsedMs) / 60_000)
  );

  /**
   * Driven by the displayed progress, not by elapsed time, so the sentence can
   * never contradict the stage chips sitting directly beneath it — the page
   * used to read "Preparing document…" while the chips said "Translating".
   */
  const msgIdx = Math.min(
    PROGRESS_MESSAGE_KEYS.length - 1,
    Math.max(0, Math.floor((displayProgress / 100) * PROGRESS_MESSAGE_KEYS.length))
  );
  const msgKey = PROGRESS_MESSAGE_KEYS[msgIdx];

  const wordCountForMsg = chat?.estimatedWordCount ??
    (chat?.fileSizeKB ? Math.round(chat.fileSizeKB * 280) : pageCountNum * 483);
  const estMin = chat?.estimatedTimeMinutes ?? estimateMinutes(pageCountNum);
  const estCost = estimateCost(pageCountNum);
  const ext = chat?.originalFileName?.split(".").pop()?.toLowerCase() || chat?.fileType || "docx";

  const getProgressMsg = () => {
    // No "taking longer" here — the remaining-time slot beside it already
    // carries that signal, and showing both said the same thing twice.
    if (msgKey === "documentInfo")
      return tProgress("documentInfo", { data: pageCountNum }).replace(" pages", pageCountNum === 1 ? " page" : " pages");
    if (msgKey === "wordCount") return tProgress("wordCount", { data: wordCountForMsg });
    if (msgKey === "estimatedTime") return tProgress("estimatedTime", { data: estMin });
    if (msgKey === "estimatedCost") return tProgress("estimatedCost", { data: estCost });
    if (msgKey === "documentType") return tProgress("documentType", { data: ext });
    return tProgress(msgKey);
  };

  const currentStageIndex = displayProgress < 10 ? 0
    : displayProgress < 25 ? 1
    : displayProgress < 50 ? 2
    : displayProgress < 85 ? 3
    : 4;

  const stageLabels = [
    tOverlay("stageUpload"),
    tOverlay("stageQueue"),
    tOverlay("stageAnalyze"),
    tOverlay("stageTranslate"),
    tOverlay("stageFinalize"),
  ];

  const handleRemoveFile = useCallback(() => {
    resetChatEditingStore();
    resetChatSuggestionsStore();
    router.push("/document");
  }, [resetChatEditingStore, resetChatSuggestionsStore, router]);

  // Reflect translation progress/status in the browser tab, so users who
  // switch tabs during a long translation can watch it from the tab itself.
  const tabStatus = liveStatus || chat?.status;
  const tabFileName = chat?.originalFileName;
  const tabTitle = !tabFileName
    ? undefined
    : tabStatus === "Completed"
      ? `✅ ${tabFileName}`
      : tabStatus === "Failed"
        ? `⚠️ ${tabFileName}`
        : jobStage
          // A named stage is real; the simulated percentage next to it is not.
          ? `⏳ ${t(`stage.${jobStage}`)} · ${tabFileName}`
          : `⏳ ${Math.round(displayProgress)}% · ${tabFileName}`;
  useDocumentTitle(tabTitle);

  // --- RENDER ---

  if (loading) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-4xl">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-48" />
        </div>
        <Card className="p-6">
          <div className="space-y-4">
            <Skeleton className="h-6 w-3/4" />
            <div className="flex gap-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-40 w-full" />
          </div>
        </Card>
      </div>
    );
  }

  if (error && liveStatus === "Failed" && chat) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-4xl">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full">
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <h1 className="text-2xl font-semibold">{chat.originalFileName}</h1>
        </div>
        <Card className="p-6">
          <div className="space-y-4">
            <span className="px-2 py-1 rounded text-sm bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
              {t("status.Failed")}
            </span>
            <p className="text-sm text-destructive">{error}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (error && !chat) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-4xl">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full mb-4">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <div className="flex items-center gap-3 p-4 rounded-xl border border-destructive/30 bg-destructive/5">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
        </div>
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-4xl">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full mb-4">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <div className="text-muted-foreground">{t("notFound")}</div>
      </div>
    );
  }

  // Made in the document's own design: two PDFs side by side, nothing to edit.
  if (chat.chatId === translationId && hydrated && chat.translationResult?.hasClonedPdf) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-[1600px]">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full">
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <h1 className="min-w-0 break-words text-2xl font-semibold">{chat.originalFileName}</h1>
        </div>
        <BackupModelNote jobId={chat.jobId} />
        <AssignToProjectBanner
          chatId={chat.chatId}
          projectId={chat.projectId}
          onAssigned={(id) => setChat((prev) => (prev ? { ...prev, projectId: id } : prev))}
        />
        <CloneResultView
          chatId={chat.chatId}
          original={reconstructedFile}
          fileName={chat.translationResult.fileName}
          report={chat.translationResult.cloneReport}
          canEdit={!!chat.translationResult.canEditClone}
        />
      </div>
    );
  }

  // Completed + hydrated — show result (reconstructedFile may be null for URI-based translations)
  if (chat.chatId === translationId && hydrated && (reconstructedFile || translatedMarkdown)) {
    return (
      <div className="container mx-auto p-3 sm:p-6 max-w-[1600px]">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full">
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-2xl font-semibold">{chat.originalFileName}</h1>
            <span className="px-2 py-1 rounded text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
              {t("status.Completed")}
            </span>
          </div>
        </div>
        <AutoFixesPanel
          autoFixes={autoFixes}
          verification={verification}
          translatedMarkdown={translatedMarkdown}
          onEdit={setTranslatedMarkdownWithoutZoomReset}
        />
        <BackupModelNote jobId={chat.jobId} />
        <AssignToProjectBanner
          chatId={chat.chatId}
          projectId={chat.projectId}
          onAssigned={(id) => setChat((prev) => (prev ? { ...prev, projectId: id } : prev))}
        />
        <ChatTranslationResultView
          currentFile={reconstructedFile}
          translatedMarkdown={translatedMarkdown}
          onEdit={setTranslatedMarkdownWithoutZoomReset}
          onRemoveFile={handleRemoveFile}
          isSuggestionsLoading={isSuggestionsLoading}
          chatId={chat.chatId}
          hasSavedDocument={chat.translationResult?.hasEditedDocument === true}
          targetLanguageId={chat.targetLanguageId}
        />
      </div>
    );
  }

  // --- IN PROGRESS: the main waiting experience ---
  const info = t.raw("processingInfo") as Record<string, string>;
  const tips = t.raw("processingTips") as Record<string, string>;
  const currentTip = tips?.[TIP_KEYS[tipIndex]] || tips?.tip1;
  const progressMsg = getProgressMsg();
  const pageCount = chat.pageCount;
  const wordCount = chat.estimatedWordCount ?? (chat.fileSizeKB ? Math.round(chat.fileSizeKB * 280) : null);
  const estMinutes = chat.estimatedTimeMinutes;

  return (
    <div className="container mx-auto p-3 sm:p-6 max-w-4xl">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={tA("back")} className="rounded-full">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-2xl font-semibold truncate">{chat.originalFileName}</h1>
      </div>

      <div className="space-y-5">
        {/* Status + timer + progress bar */}
        <Card className="p-6">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            {jobStage === "ready" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden />
            ) : (
              <Loader2 className="h-4 w-4 animate-spin text-accent-text shrink-0" />
            )}
            <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 shrink-0">
              {/* The backend's own stage is more specific than the coarse
                  status, so prefer it. Older jobs report no stage and fall
                  back to the status map. */}
              {jobStage
                ? t(`stage.${jobStage}`)
                : t(`status.${getDisplayStatus(liveStatus || chat.status)}`)}
            </span>
            <span className="text-xs text-muted-foreground shrink-0">
              {t("elapsed")}: <span className="font-mono tabular-nums">{formatElapsed(elapsedSeconds)}</span>
            </span>
          </div>

          {/*
            Progress is the anchor of this screen, so it gets the largest type.
            Remaining time sits beside it because "how much longer" is the
            question people are actually asking while they wait — it used to be
            a static figure buried in the metadata grid below.
          */}
          <div className="flex items-end justify-between gap-4 mb-2">
            <div className="min-w-0">
              <div className="text-4xl font-semibold tabular-nums leading-none text-accent-text">
                {isIndeterminate ? "–" : `${Math.round(displayProgress)}%`}
              </div>
              {/* The message ladder is driven by the simulated curve, so beside a
                  real stage it can name a different step than the list below. */}
              {!jobStage && (
                <p className="mt-2 text-sm text-muted-foreground truncate">{progressMsg}</p>
              )}
            </div>
            {/* `estimatedTimeWithValue` already reads "Estimated time: about N
                minutes", so it needs no separate label above it. */}
            <p
              className={`shrink-0 text-right text-sm max-w-[45%] ${
                isOverdue ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
              }`}
            >
              {isOverdue
                ? tOverlay("takingLonger")
                : tOverlay("estimatedTimeWithValue", { minutes: remainingMinutes })}
            </p>
          </div>

          <ProgressBar
            value={displayProgress}
            indeterminate={isIndeterminate}
            size="md"
            tone="brand"
            label={jobStage ? t(`stage.${jobStage}`) : progressMsg}
            className="mb-3"
          />

          {/* The backend's own stages, when it reports them. The chips below
              are the fallback for jobs created before it did. */}
          {jobStage && <TranslationStageList stage={jobStage} className="mt-4" />}

          {!jobStage && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {stageLabels.map((label, index) => {
              const isDone = index < currentStageIndex;
              const isCurrent = index === currentStageIndex;
              return (
                <span
                  key={STAGE_LABELS_EN[index]}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all duration-300 inline-flex items-center gap-1 ${
                    isDone
                      ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-950/40 dark:border-green-800/40 dark:text-green-400"
                      : isCurrent
                        ? "bg-primary/10 border-primary/30 text-primary font-medium animate-pulse"
                        : "bg-muted/50 border-border text-muted-foreground"
                  }`}
                >
                  {isDone && <CheckCircle2 className="h-3 w-3" />}
                  {isCurrent && <Loader2 className="h-3 w-3 animate-spin" />}
                  {label}
                </span>
              );
            })}
          </div>
          )}
        </Card>

        {/* Translation info */}
        <Card className="p-6">
          <h3 className="font-semibold text-foreground mb-4">{info?.title ?? "Translation in progress"}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">{info?.fileType ?? "File type"}</p>
              <p className="font-medium text-sm uppercase">{chat.fileType || "–"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">{info?.sourceLanguage ?? "Source"}</p>
              <p className="font-medium text-sm">{chat.sourceLanguageName || "Auto"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">{info?.targetLanguage ?? "Target"}</p>
              <p className="font-medium text-sm">{chat.targetLanguageName || "–"}</p>
            </div>
            {pageCount != null && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">{info?.pages ?? "Pages"}</p>
                <p className="font-medium text-sm">{pageCount}</p>
              </div>
            )}
            {wordCount != null && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">{info?.approxWords ?? "Approx. words"}</p>
                <p className="font-medium text-sm">~{wordCount.toLocaleString()}</p>
              </div>
            )}
            {estMinutes != null && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">{info?.estimatedTime ?? "Est. time"}</p>
                <p className="font-medium text-sm">~{estMinutes} min</p>
              </div>
            )}
          </div>
        </Card>

        {/* Did you know? — auto-rotating */}
        <Card className="p-5 border-dashed">
          <h3 className="font-semibold text-foreground mb-2 flex items-center gap-2">
            <span className="text-primary text-lg">💡</span> {tips?.title ?? "Did you know?"}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed transition-opacity duration-500">
            {currentTip}
          </p>
        </Card>

        {/* Reassurance */}
        <p className="text-sm text-muted-foreground text-center">
          {info?.leaveAndReturn ?? t("processing")}
        </p>
      </div>
    </div>
  );
}
