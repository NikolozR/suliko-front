"use client";
import React, { ChangeEvent, useState, useEffect, useRef } from "react";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/features/ui/components/ui/card";
import { Upload } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useUserStore } from "@/features/auth/store/userStore";
import { AuthModal } from "@/features/auth";
// DISABLED: Unused imports - Splitting functionality is kept in repository but not used
// import { PageWarningModal } from "@/shared/components/PageWarningModal";
// import { PageRangeSelector } from "@/shared/components/PageRangeSelector";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import TranslationResultView from "./TranslationResultView";
import DocumentUploadView from "./DocumentUploadView";
import TranslationSubmitButton from "./TranslationSubmitButton";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import ErrorAlert from "@/shared/components/ErrorAlert";
import { EmailPromptModal } from "@/shared/components/EmailPromptModal";
import { startTranslationProject } from "../utils/startTranslationProject";
import { DocumentTranslateError } from "../services/translationService";
import { canClone, CLONE_FORMAT, CloneError } from "../services/cloneService";
import { handOverOffice, OFFICE_FORMATS, officeKindOf } from "../services/officeService";
import ScannedPdfDialog from "./ScannedPdfDialog";

/** The "formatted document" deliverable (see DELIVERABLES in JobPanel). */
const FORMATTED_DOCUMENT_FORMAT = 6;
import { suggestNameTranslations } from "../services/nameTranslationService";
import { useNameSearch } from "../hooks/useNameSearch";
import NameReviewModal from "./NameReviewModal";
import {
  NameTranslationItem,
  DEFAULT_DOCUMENT_OUTPUT_FORMAT,
} from "../types/types.Translation";
import { moveChatToProject, uploadOriginalForChat } from "@/features/chatHistory";
import { getProjectNames, saveProjectNames, type ProjectNameTranslation } from "@/features/projects";
// DISABLED: Unused import - Splitting functionality is kept in repository but not used
// import { extractPagesFromDocument } from "../utils/extractPages";
import { saveFileToStorage, getFileFromStorage, clearFileFromStorage, getMetadataFromStorage, saveOriginalFileForChat, type DocumentMetadata } from "@/shared/utils/fileStorage";
import { MAX_DOCUMENT_UPLOAD_BYTES, formatBytes, isAcceptedDocumentName } from "../constants/uploadLimits";
import { prepareDocumentUpload, PrepareUploadError } from "../services/prepareUploadService";
import type { PrepareUploadResponse } from "../types/types.Translation";
import LanguageSelect from "./LanguageSelect";
import { DeliverableSelect, InstructionsBlock, NamesBlock, QuoteBlock } from "./JobPanel";
import InProgressView from "./InProgressView";
import { useJobStage } from "../hooks/useJobStage";
import { Button } from "@/features/ui/components/ui/button";
import { ArrowRightLeft } from "lucide-react";
import { useSuggestionsStore } from "../store/suggestionsStore";
import { useOrderHandOffStore, useOrderOfFile, useOrderSource } from "@/features/orders/orderSource";
import { noteOrderTranslation } from "@/features/orders/orderTranslations";
import { OrderSourceBanner } from "@/features/orders/components/OrderSourceBanner";
import PageCountDisplay from "./PageCountDisplay";
import { estimateMinutes } from "@/features/translation/utils/translationEta";
import { useCountdown } from "@/hooks";
import { ocrToHtml } from "@/features/translation/services/conversionsService";
import ProgressBar from "@/shared/components/ProgressBar";
import { startRouteProgress } from "@/shared/components/RouteTransitionProgress";

// DISABLED: Unused import - Splitting functionality is kept in repository but not used
// import toaster, { toast } from 'react-hot-toast'
import toaster from 'react-hot-toast'

const isFileListAvailable =
  typeof window !== "undefined" && "FileList" in window;

const documentTranslationSchema = z.object({
  currentFile: z
    .any()
    .nullable()
    .refine((files) => {
      if (!files) return false;
      return (
        (isFileListAvailable &&
          files instanceof FileList &&
          files.length > 0) ||
        (files && typeof files === "object" && files.length > 0)
      );
    }, "Please select a file to translate.")
    .refine((files) => {
      if (!files || !files.length) return false;
      const file = files[0];
      return file && file.size <= MAX_DOCUMENT_UPLOAD_BYTES;
    }, `File must be ${formatBytes(MAX_DOCUMENT_UPLOAD_BYTES)} or smaller.`),
  currentTargetLanguageId: z.number(),
  currentSourceLanguageId: z.number(),
  isSrt: z.boolean().optional(),
});

export type DocumentFormData = z.infer<typeof documentTranslationSchema>;

const NAME_DETECTION_STORAGE_KEY = "suliko:nameDetectionEnabled";

const nameKey = (original: string) => original.trim().toLowerCase();

const stripId = ({ original, translation, type }: ProjectNameTranslation): NameTranslationItem => ({
  original,
  translation,
  type,
});

/** Merge a saved project glossary with extra confirmed pairs, deduped by original (extras win). */
const mergeNames = (
  saved: ProjectNameTranslation[],
  extra: NameTranslationItem[]
): NameTranslationItem[] => {
  const byKey = new Map<string, NameTranslationItem>();
  for (const p of saved) {
    if (p.original?.trim()) byKey.set(nameKey(p.original), stripId(p));
  }
  for (const e of extra) {
    if (e.original?.trim()) {
      byKey.set(nameKey(e.original), {
        original: e.original.trim(),
        translation: e.translation,
        type: e.type,
      });
    }
  }
  return Array.from(byKey.values());
};


const DocumentTranslationCard = () => {
  const t = useTranslations("DocumentTranslationCard");
  const tButton = useTranslations("TranslationButton");
  const tCommon = useTranslations("CommonLanguageSelect");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showEmailModal, setShowEmailModal] = useState<boolean>(false);

  // DISABLED: Unused state - Splitting functionality is kept in repository but not used
  // const [showPageWarning, setShowPageWarning] = useState<boolean>(false);
  // const [showPageRangeSelector, setShowPageRangeSelector] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFormData, setLastFormData] = useState<DocumentFormData | null>(null);
  const [/*loadingProgressState*/, /*setLoadingProgressState*/] = useState<number>(0);
  const [/*loadingMessageState*/, /*setLoadingMessageState*/] = useState<string>("");
  const { suggestionsLoading } = useSuggestionsStore();
  const { token } = useAuthStore();
  const { userProfile, fetchUserProfile, fetchUserProfileWithRetry } = useUserStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const projectName = searchParams.get("projectName");
  const {
    realPageCount,
    currentFile,
    setCurrentFile,
    translatedMarkdown,
    setTranslatedMarkdown,
    setTranslatedMarkdownWithoutZoomReset,
    currentTargetLanguageId,
    setCurrentTargetLanguageId,
    currentSourceLanguageId,
    setCurrentSourceLanguageId,
    estimatedPageCount,
    selectedPageRange,
    // DISABLED: Unused setter - Splitting functionality is kept in repository but not used
    // setSelectedPageRange,
  } = useDocumentTranslationStore();
  const [isButtonHighlighted, setIsButtonHighlighted] = useState(false);
  const [isOcrOnly, setIsOcrOnly] = useState(false);
  // Output format for document (non-SRT) translations. Defaults to the standard HTML output.
  const [outputFormat, setOutputFormat] = useState<number>(DEFAULT_DOCUMENT_OUTPUT_FORMAT);
  // "Same design" was refused because no text could be read in the file (a blank or poor scan).
  const [showScannedDialog, setShowScannedDialog] = useState(false);
  // The next submit is that dialog's "Try anyway": the scan is read leniently. If that fails too,
  // it is said plainly instead of showing the same dialog again.
  const tryAnywayRef = useRef(false);
  // Set when the user takes the formatted document from that dialog: the submit
  // waits for the format change to render, so it goes out with the new format.
  const [resubmitAsFormatted, setResubmitAsFormatted] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [isDetectingNames, setIsDetectingNames] = useState(false);
  /**
   * What the submit is actually doing right now. Only real transitions —
   * name detection, bytes going up, and the request going out. The upload is
   * the one step with a measurable percentage; the rest are named, not timed.
   */
  const [submitStage, setSubmitStage] = useState<null | "detectingNames" | "uploading" | "starting">(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  /**
   * The file as the server measured it. Prepared on selection rather than on
   * submit, because its pageCount is the number the user is quoted and the
   * number they are billed — the client can no longer derive either.
   */
  /** Set once a job is running, so the screen shows progress instead of navigating. */
  const [activeJob, setActiveJob] = useState<{ chatId: string; jobId: string; fileName: string } | null>(null);
  const [prepared, setPrepared] = useState<PrepareUploadResponse | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparePercent, setPreparePercent] = useState(0);
  const [showNameModal, setShowNameModal] = useState(false);
  const [detectedNames, setDetectedNames] = useState<NameTranslationItem[]>([]);
  const [pendingTranslationData, setPendingTranslationData] = useState<DocumentFormData | null>(null);
  // Saved project glossary carried across the review modal (project flow only).
  const [pendingSavedNames, setPendingSavedNames] = useState<ProjectNameTranslation[]>([]);
  // Standalone-only opt-in for name detection; remembered per browser. Default OFF.
  /**
   * Default on. Consistent naming across a user's documents is the point of the
   * feature, and defaulting it off meant most people never discovered it — it
   * was a 22px unlabelled switch. Only an explicit "0" in storage turns it off,
   * so a user who has actively opted out keeps that choice.
   */
  const [nameDetectionEnabled, setNameDetectionEnabled] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setNameDetectionEnabled(window.localStorage.getItem(NAME_DETECTION_STORAGE_KEY) !== "0");
  }, []);

  const toggleNameDetection = () => {
    setNameDetectionEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(NAME_DETECTION_STORAGE_KEY, next ? "1" : "0");
      }
      return next;
    });
  };

  const hasFile = currentFile && currentFile.length > 0;
  // The design can be kept for a PDF only: another file gets the formatted document instead.
  const cloneAvailable = !hasFile || canClone(currentFile[0]);
  const chosenFormat = outputFormat === CLONE_FORMAT && !cloneAvailable ? 6 : outputFormat;

  // A bureau's file, when the address names one (an order's "Translate"), and
  // the order the file on screen belongs to for as long as it is that file.
  const orderSource = useOrderSource();
  const orderOfFile = useOrderOfFile(currentFile);
  const orderFileTaken = useRef<File | null>(null);

  /**
   * What the quote is allowed to show as the page count.
   *
   * `null` means "not resolved yet" and puts the quote figures into a skeleton
   * with the CTA disabled. That is deliberate: `estimatedPageCount` falls back
   * to a file-size heuristic for types we cannot really count, and presenting a
   * guess as the number the user is charged is what made the old balance check
   * fail after the click rather than before it.
   */
  const quotedPageCount: number | null = (() => {
    if (!hasFile) return null;
    // Subtitles never go through prepare-upload -- /Document/srt/translate takes
    // the file directly and bills a flat single page. Without this they had no
    // prepared record, so the quote sat on "reading the page count" and the
    // submit button stayed disabled forever.
    if (currentFile?.[0]?.name?.toLowerCase().endsWith(".srt")) return 1;
    if (isPreparing) return null;
    return prepared?.pageCount ?? null;
  })();

  const quoteEtaMin = quotedPageCount ? Math.max(1, estimateMinutes(quotedPageCount)) : 0;
  const quoteEtaMax = quotedPageCount ? Math.max(2, Math.round(quoteEtaMin * 1.35)) : 0;

  const job = useJobStage(activeJob?.jobId ?? null);

  useEffect(() => {
    if (!activeJob) return;
    if (job.outcome === "completed") {
      // The result view lives on the wait page, and the URL already points
      // there, so this is a navigation the user cannot perceive as a jump.
      startRouteProgress();
      router.push(`/translations/${activeJob.chatId}`);
    }
  }, [job.outcome, activeJob, router]);

  // Re-read the balance whenever a job reaches a terminal state.
  //
  // The balance moves twice over a job's life: the API debits the page count when
  // the job is created, and refunds it if the job fails. Neither shows up here on
  // its own -- the figure comes from the user profile, and the store holding it is
  // persisted, so a stale number survives even a reload.
  //
  // This used to be covered by accident. The old flow pushed the user to the wait
  // page while the job was still running, and that page refreshes the profile when
  // it watches a job finish. Running the job in place removed that: the wait page
  // is now reached after the job is already complete, and it skips its own
  // completion handler in that case. So the debit happened and the screen kept
  // showing the old figure.
  useEffect(() => {
    if (!activeJob) return;
    if (job.outcome === "running") return;
    void fetchUserProfileWithRetry(3, 1000);
  }, [job.outcome, activeJob, fetchUserProfileWithRetry]);

  /** Saved glossary size, shown instead of hiding the control inside a project. */
  const [projectGlossaryCount, setProjectGlossaryCount] = useState<number>(0);
  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    getProjectNames(projectId)
      .then((names) => { if (!cancelled) setProjectGlossaryCount(names.length); })
      .catch(() => { /* the panel simply omits the count */ });
    return () => { cancelled = true; };
  }, [projectId]);
  const currentFileObj = hasFile ? currentFile[0] : null;


  // Shared with the progress bar and the wait page, so the same document is
  // never quoted two different durations in one session.
  const countdownMinutes = estimateMinutes(estimatedPageCount);

  const { start, stop } = useCountdown({
    initialMinutes: countdownMinutes,
    autoStart: false, // We'll start it manually
    onComplete: () => {
      // When countdown completes, show "taking longer" message
    }
  });

  // Start countdown when loading starts
  useEffect(() => {
    if (isLoading) {
      start();
    } else {
      stop();
    }
  }, [isLoading, start, stop]);



  const {
    handleSubmit,
    formState: { errors },
    setValue,
    clearErrors,
    watch,
  } = useForm<DocumentFormData>({
    resolver: zodResolver(documentTranslationSchema),
    defaultValues: {
      currentFile: null,
      currentTargetLanguageId: 1,
      currentSourceLanguageId: 0,
      isSrt: false,
    },
  });

  // DISABLED: Show page warning - Splitting functionality is kept in repository but not used
  // useEffect(() => {
  //   if (realPageCount && realPageCount > 3) {
  //     setShowPageWarning(true);
  //   }
  // }, [realPageCount]);

  // DISABLED: Show page range selector when document has more than 10 pages
  // Splitting functionality is kept in repository but not used
  // useEffect(() => {
  //   if (realPageCount && realPageCount > 10 && currentFileObj) {
  //     // Reset selection when a new document is uploaded
  //     if (!selectedPageRange) {
  //       setShowPageRangeSelector(true);
  //     }
  //   } else {
  //     // Clear selection if document has 10 or fewer pages
  //     if (realPageCount && realPageCount <= 10) {
  //       setSelectedPageRange(null);
  //       setShowPageRangeSelector(false);
  //     }
  //   }
  // }, [realPageCount, currentFileObj, selectedPageRange, setSelectedPageRange]);

  useEffect(() => {
    setValue("currentTargetLanguageId", currentTargetLanguageId);
    setValue("currentSourceLanguageId", currentSourceLanguageId);
  }, [currentTargetLanguageId, currentSourceLanguageId, setValue]);

  // The names are looked for as soon as the server holds the file, so the review dialog is usually
  // ready when translate is pressed. Only when the review is on: it is the only thing that uses them.
  const { waitForResult: waitForNames } = useNameSearch({
    fileUri: prepared?.fileUri,
    mimeType: prepared?.mimeType,
    sourceLanguageId: currentSourceLanguageId,
    targetLanguageId: currentTargetLanguageId,
    enabled: !!token && !isOcrOnly && !watch("isSrt") && !activeJob && (nameDetectionEnabled || !!projectId),
  });

  /**
   * Names for the review modal, from the dedicated name search (one small call, about 5 s on 20
   * pages). Only if that failed does the old search run: it re-uploads the file and makes two
   * model calls, so it gets a time budget.
   */
  const NAME_SEARCH_BUDGET_MS = 25_000;
  const detectNames = async (data: DocumentFormData): Promise<NameTranslationItem[]> => {
    const found = await waitForNames();
    if (found) return found;

    // The dedicated search failed (null; "no names" is an empty list and ends here). The old
    // search takes about 100 s on 20 pages with the button stuck on "Finding names", and names are
    // a refinement, so past the budget the translation goes ahead without a names review.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NAME_SEARCH_BUDGET_MS);
    try {
      return await suggestNameTranslations(
        data.currentFile[0],
        data.currentSourceLanguageId,
        data.currentTargetLanguageId,
        controller.signal
      );
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return [];
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };


  // Restore file from storage when user returns after authentication
  useEffect(() => {
    const restoreFile = async () => {
      if (!token || currentFileObj || typeof window === 'undefined' || !('indexedDB' in window)) return;

      try {
        const storedFile = await getFileFromStorage();
        const storedMetadata = await getMetadataFromStorage();

        if (!storedFile) return;

        // Reconstruct FileList
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(storedFile);
        const fileList = dataTransfer.files;

        setCurrentFile(fileList);
        setValue("currentFile", fileList);
        clearErrors("currentFile");

        // Set SRT flag
        setValue("isSrt", storedFile.name.split(".").pop()?.toLowerCase() === "srt");

        // Restore metadata
        if (storedMetadata) {
          const { setRealPageCount, setCurrentSourceLanguageId, setCurrentTargetLanguageId } =
            useDocumentTranslationStore.getState();

          if (storedMetadata.realPageCount != null) setRealPageCount(storedMetadata.realPageCount);
          if (storedMetadata.currentSourceLanguageId != null) setCurrentSourceLanguageId(storedMetadata.currentSourceLanguageId);
          if (storedMetadata.currentTargetLanguageId != null) setCurrentTargetLanguageId(storedMetadata.currentTargetLanguageId);
        }

        // Clear storage after restoring
        await clearFileFromStorage();
      } catch (err) {
        console.error("Failed to restore file from storage:", err);
      }
    };

    restoreFile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Clear stored file after successful translation
  useEffect(() => {
    const clearStorageAfterTranslation = async () => {
      if (translatedMarkdown && typeof window !== 'undefined' && 'indexedDB' in window) {
        try {
          await clearFileFromStorage();
        } catch (error) {
          console.error("Failed to clear file from storage after translation:", error);
        }
      }
    };

    clearStorageAfterTranslation();
  }, [translatedMarkdown]);


  // The order's file has arrived: put it on the screen as if it had been
  // picked, in the languages the bureau asked for.
  useEffect(() => {
    if (orderSource.status !== "ready" || orderFileTaken.current === orderSource.file) return;
    orderFileTaken.current = orderSource.file;

    const transfer = new DataTransfer();
    transfer.items.add(orderSource.file);
    const files = transfer.files;
    useOrderHandOffStore.getState().setHandOff({ files, source: orderSource.source });
    void takeFiles(files);
    if (orderSource.sourceLanguageId) setCurrentSourceLanguageId(orderSource.sourceLanguageId);
    if (orderSource.targetLanguageId) setCurrentTargetLanguageId(orderSource.targetLanguageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderSource]);

  useEffect(() => {
    if (currentFile && currentFile.length > 0) {
      setValue("currentFile", currentFile, { shouldValidate: true });
      clearErrors("currentFile");
    } else {
      setValue("currentFile", null);
    }
  }, [currentFile, setValue, clearErrors]);

  // Save file to storage before navigating to sign-in
  const handleSaveFileBeforeAuth = async () => {
    if (currentFileObj && typeof window !== 'undefined' && 'indexedDB' in window) {
      try {
        const metadata: DocumentMetadata = {
          realPageCount,
          selectedPageRange,
          currentSourceLanguageId,
          currentTargetLanguageId,
        };
        await saveFileToStorage(currentFileObj, metadata);
      } catch (error) {
        console.error("Failed to save file to storage:", error);
      }
    }
  };

  const handleFileClick = () => {
    // Allow file upload without authentication
    // Authentication will be checked when user tries to translate
    return true;
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) return;

    const file = event.target.files[0];

    // The picker filters by type; a drop does not, so check here too.
    if (!isAcceptedDocumentName(file.name)) {
      toaster.error(t("unsupportedFile", { name: file.name }), { duration: 6000 });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_DOCUMENT_UPLOAD_BYTES) {
      toaster.error(
        t("fileTooLarge", {
          name: file.name,
          size: formatBytes(file.size),
          max: formatBytes(MAX_DOCUMENT_UPLOAD_BYTES),
        }),
        { duration: 6000 }
      );
      event.target.value = "";
      return;
    }

    await takeFiles(event.target.files);
  };

  /**
   * What happens to a file once it is on the screen, however it got here: the
   * picker, a drop, or an order's "Translate" (a bureau's file, fetched).
   */
  const takeFiles = async (files: FileList) => {
    const file = files[0];

    // A spreadsheet or a deck has its own translation: go straight to it, with the languages chosen here.
    const officeKind = officeKindOf(file.name);
    if (officeKind) {
      handOverOffice({
        kind: officeKind,
        file,
        sourceLanguageId: currentSourceLanguageId,
        targetLanguageId: currentTargetLanguageId,
      });
      router.push(OFFICE_FORMATS[officeKind].route);
      return;
    }
    const fileExtension = file.name.split(".").pop()?.toLowerCase() || "";
    const isSrtFile = fileExtension === "srt";

    // Clear previous translation results and suggestions
    setTranslatedMarkdown("");
    const { setSuggestions, setJobId, setChatId } = useDocumentTranslationStore.getState();
    setSuggestions([]);
    setJobId("");
    setChatId("");
    useSuggestionsStore.getState().reset();

    // Update current file in state and form
    setCurrentFile(files);
    setValue("currentFile", files);
    setValue("isSrt", isSrtFile);
    clearErrors("currentFile");

    // Highlight translate button briefly
    setIsButtonHighlighted(true);
    setTimeout(() => setIsButtonHighlighted(false), 3000);

    // Hand the file to the server straight away. Its pageCount is what the
    // user is quoted and what they are billed, so the quote cannot be shown
    // until this returns — and the old failure mode, where someone who never
    // scrolled the preview was quoted 1 page for a 200-page PDF, disappears.
    setPrepared(null);
    const { setRealPageCount, setIsCountingPages } = useDocumentTranslationStore.getState();
    // A Word file's page count comes from prepare-upload, which measures the
    // file before converting it. It used to be fetched by a second upload of
    // the same file to /Document/count-pages, run alongside this one.
    const countsWordPages = fileExtension === "docx" && !!token;
    if (countsWordPages) {
      setIsCountingPages(true);
      setRealPageCount(null);
    }
    if (token && !isSrtFile) {
      setIsPreparing(true);
      setPreparePercent(0);
      prepareDocumentUpload(file, {
        onProgress: (fraction) => setPreparePercent(Math.round(fraction * 100)),
      })
        .then((result) => {
          setPrepared(result);
          if (countsWordPages) setRealPageCount(result.pageCount ?? null);
        })
        .catch((err) => {
          setPrepared(null);
          if (countsWordPages) setRealPageCount(null);
          setError(
            err instanceof PrepareUploadError
              ? err.message
              : t("progress.unexpectedError")
          );
        })
        .finally(() => {
          setIsPreparing(false);
          if (countsWordPages) setIsCountingPages(false);
        });
    }

    if (!countsWordPages && fileExtension !== "pdf") {
      // For non-PDF/non-DOCX, reset page count
      setRealPageCount(null);
      setIsCountingPages(false);
    }
  };

  const handleRemoveFile = async () => {
  // Clear translation result and OCR flag
  setTranslatedMarkdown("");
  setIsOcrOnly(false);
  setPrepared(null);
  setIsPreparing(false);
  setPreparePercent(0);

  // Clear form values
  setValue("currentFile", null, { shouldValidate: false });
  setValue("isSrt", false, { shouldValidate: false });
  clearErrors("currentFile");

  // Clear document translation store states
  const { setRealPageCount, setIsCountingPages } = useDocumentTranslationStore.getState();
  setRealPageCount(null);
  setIsCountingPages(false);

  // Clear IndexedDB storage if any
  if (typeof window !== "undefined" && "indexedDB" in window) {
    try {
      await clearFileFromStorage();
    } catch (error) {
      console.error("Failed to clear file from storage:", error);
    }
  }

  // Only reset the file input element once
  const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
  if (fileInput && fileInput.files?.length) {
    fileInput.value = "";
  }

  // Only update currentFile once after everything else is done
  setCurrentFile(null);
};

  const onSubmit = async (
    data: DocumentFormData,
    confirmedNames?: NameTranslationItem[] | React.BaseSyntheticEvent
  ) => {
    if (!token) {
      // Save file to storage before showing auth modal
      await handleSaveFileBeforeAuth();
      setShowAuthModal(true);
      return;
    }

    if (!data.currentFile || data.currentFile.length === 0) {
      return;
    }

    // For OCR mode, skip page balance check and page range validation
    if (!isOcrOnly) {
      // DISABLED: Check if page range selection is required and selected
      // Splitting functionality is kept in repository but not used
      // if (realPageCount && realPageCount > 10) {
      //   if (!selectedPageRange) {
      //     setShowPageRangeSelector(true);
      //     toast.error(t("pageSelection.required"))
      //     // setError(t("pageSelection.required"));
      //     return;
      //   }
      // }

      // Check if user is logged in (has user profile)
      // If not, refresh session and retry
      let currentUserProfile = userProfile;
      if (!currentUserProfile) {
        try {
          await fetchUserProfile();
          // Get updated profile after refresh
          currentUserProfile = useUserStore.getState().userProfile;
          if (!currentUserProfile) {
            setError("Failed to load user profile. Please try again.");
            return;
          }
        } catch (error) {
          console.error("Failed to refresh session:", error);
          setError("Failed to load user profile. Please try again.");
          return;
        }
      }

      // Check if user has sufficient page balance
      const pagesNeeded = Math.ceil(estimatedPageCount || 0);
      const userPages = Math.floor(currentUserProfile?.balance || 0);

      if (pagesNeeded > userPages) {
        setError(t('pageCount.insufficientPages', { needed: pagesNeeded, available: userPages }));
        return;
      }
    }

    // Pre-translation name handling (normal document translation only — not SRT or OCR-only).
    // `confirmedNames` is an array only when re-invoked from the review modal; the initial
    // react-hook-form submit passes its event object here, so we discriminate with Array.isArray.
    let reviewedNames: NameTranslationItem[] = Array.isArray(confirmedNames) ? confirmedNames : [];
    if (!Array.isArray(confirmedNames) && !isOcrOnly && !data.isSrt) {
      if (projectId) {
        // Project flow: auto-apply the saved glossary, review only names not already saved.
        try {
          setIsDetectingNames(true);
          setSubmitStage("detectingNames");
          // Detection is resilient: a failure here still applies the saved glossary.
          const [savedPairs, detected] = await Promise.all([
            getProjectNames(projectId).catch(() => [] as ProjectNameTranslation[]),
            detectNames(data).catch(() => [] as NameTranslationItem[]),
          ]);
          const savedKeys = new Set(savedPairs.map((p) => nameKey(p.original)));
          const newOnes = detected.filter((d) => !savedKeys.has(nameKey(d.original)));
          if (newOnes.length > 0) {
            setPendingSavedNames(savedPairs);
            setDetectedNames(newOnes);
            setPendingTranslationData(data);
            setShowNameModal(true);
            return; // resumes from the modal's confirm/skip handlers
          }
          // No new names — translate with the existing glossary, no review needed.
          reviewedNames = savedPairs.map(stripId);
        } catch (err) {
          console.error("Project name detection failed; proceeding without name review:", err);
        } finally {
          setIsDetectingNames(false);
        }
      } else if (nameDetectionEnabled) {
        // Standalone flow: only when the user has opted in via the toggle.
        try {
          setIsDetectingNames(true);
          setSubmitStage("detectingNames");
          const names = await detectNames(data);
          if (names.length > 0) {
            setPendingSavedNames([]);
            setDetectedNames(names);
            setPendingTranslationData(data);
            setShowNameModal(true);
            return; // flow resumes from the modal's confirm/skip handlers
          }
        } catch (err) {
          console.error("Name detection failed; proceeding without name review:", err);
        } finally {
          setIsDetectingNames(false);
        }
      }
    }

    // Store form data for retry
    setLastFormData(data);

    try {
      setIsLoading(true);

      // Handle OCR Only mode
      if (isOcrOnly) {
        const fileToOcr = data.currentFile[0];

        // DISABLED: Extract pages if page range is selected (for OCR mode too)
        // Splitting functionality is kept in repository but not used
        // if (realPageCount && realPageCount > 10 && selectedPageRange) {
        //   setManualProgress(15, t("progress.extractingPages"));
        //   const extractedFile = await extractPagesFromDocument(
        //     fileToOcr,
        //     selectedPageRange.startPage,
        //     selectedPageRange.endPage
        //   );
        //   
        //   if (!extractedFile) {
        //     setError(t("pageSelection.extractionNotSupported"));
        //     setIsLoading(false);
        //     reset();
        //     return;
        //   }
        //   
        //   fileToOcr = extractedFile;
        // }

        const htmlContent = await ocrToHtml(fileToOcr);
        setTranslatedMarkdown(htmlContent);
        return;
      }

      // Normal translation flow
      // DISABLED: Extract pages if page range is selected
      // Splitting functionality is kept in repository but not used
      // let fileToTranslate = data.currentFile[0];
      // if (realPageCount && realPageCount > 10 && selectedPageRange) {
      //   setManualProgress(5, t("progress.extractingPages"));
      //   const extractedFile = await extractPagesFromDocument(
      //     fileToTranslate,
      //     selectedPageRange.startPage,
      //     selectedPageRange.endPage
      //   );
      //   
      //   if (!extractedFile) {
      //     // If extraction is not supported (e.g., DOCX), show error
      //     setError(t("pageSelection.extractionNotSupported"));
      //     setIsLoading(false);
      //     reset();
      //     return;
      //   }
      //   
      //   fileToTranslate = extractedFile;
      //   
      //   // Create a new FileList with the extracted file
      //   const dataTransfer = new DataTransfer();
      //   dataTransfer.items.add(extractedFile);
      //   const newFileList = dataTransfer.files;
      //   
      //   // Update form data with extracted file
      //   data.currentFile = newFileList;
      //   setValue("currentFile", newFileList);
      // }

      setSubmitStage("uploading");
      setUploadPercent(0);
      const { chatId, jobId } = await startTranslationProject(
        data,
        estimatedPageCount || 1,
        reviewedNames,
        chosenFormat,
        {
          // Already uploaded at selection time; this only re-uploads if
          // something went wrong and we have nothing prepared.
          prepared,
          instructions,
          lenient: tryAnywayRef.current,
          onUploadProgress: (fraction) => setUploadPercent(Math.round(fraction * 100)),
          onStarting: () => setSubmitStage("starting"),
        }
      );

      // Persist the original file so the translation detail page can show the preview.
      // URI-based (Gemini) translations don't store bytes on the backend during translation,
      // so we persist them in two places:
      if (!data.isSrt) {
        // 1. Server-side copy — visible on any device for ~1 month (primary preview source).
        //    A clone's original was stored when it was sent.
        if (chosenFormat !== CLONE_FORMAT) uploadOriginalForChat(chatId, data.currentFile[0]).catch(() => {});
        // 2. Browser-local copy — instant preview in this browser until cache is cleared.
        if (typeof window !== 'undefined' && 'indexedDB' in window) {
          saveOriginalFileForChat(chatId, data.currentFile[0]).catch(() => {});
        }
      }
      // Also update the in-memory store so the translation page can use it instantly
      useDocumentTranslationStore.getState().setChatId(chatId);

      if (projectId) {
        moveChatToProject(chatId, projectId).catch(() => {});
      }
      // A bureau's file: note which order this translation is for, so its
      // result can be sent there and the order can point back at it.
      if (orderOfFile) noteOrderTranslation(chatId, orderOfFile);

      window.dispatchEvent(new Event("translations-updated"));

      // The job now runs in place. This used to push to /translations/[chatId]
      // at a scripted 12%, moving people off the screen they were working on
      // before anything had actually happened, and replacing a real document
      // with a simulated progress bar.
      //
      // The URL is rewritten underneath so the job stays linkable and survives
      // a reload — a refresh lands on the wait page, which renders the same
      // stages from the same endpoint. history.replaceState rather than
      // router.replace, because the latter would navigate and defeat the point.
      setActiveJob({ chatId, jobId, fileName: data.currentFile[0].name });

      // The debit happens when the job is created, not when it finishes, so the
      // quoted balance is out of date from this moment on.
      void fetchUserProfileWithRetry(3, 1000);
      if (typeof window !== "undefined") {
        const locale = window.location.pathname.split("/")[1] || "en";
        window.history.replaceState(null, "", `/${locale}/translations/${chatId}`);
      }
    } catch (err) {
      console.error("Translation failed:", err);
      if (err instanceof DocumentTranslateError && err.reason === "insufficientBalance") {
        // The balance moved between the quote and the click — another job, or
        // a top-up spent elsewhere. Say so in our own words and refresh the
        // figure so the panel stops showing a number the server disagrees with.
        setError(t("translateError.insufficientBalance"));
        fetchUserProfile().catch(() => {});
      } else if (err instanceof DocumentTranslateError && err.reason === "sameLanguage") {
        setError(t("translateError.sameLanguage"));
      } else if (err instanceof DocumentTranslateError && err.reason === "fileChanged") {
        // The URI no longer matches what was measured, so the prepared upload
        // is void — drop it and make the user pick the file again.
        setError(t("translateError.fileChanged"));
        setPrepared(null);
      } else if (err instanceof CloneError && err.reason === "noTextLayer" && !tryAnywayRef.current) {
        // Not a failure the user caused: offer the format that works, or another try.
        setShowScannedDialog(true);
      } else if (err instanceof CloneError && err.reason !== "unknown") {
        // Found before anything was charged, so each says what to do instead.
        setError(t(`translateError.${err.reason}`));
        if (err.reason === "insufficientBalance") fetchUserProfile().catch(() => {});
      } else {
        // Prefer the server's explanation (e.g. an unsupported file type) over the
        // generic fallback — otherwise every failure looks identical to the user.
        const detail = err instanceof Error ? err.message.trim() : "";
        setError(detail ? `${t("progress.unexpectedError")} ${detail}` : t("progress.unexpectedError"));
      }
    } finally {
      tryAnywayRef.current = false;
      setIsLoading(false);
      setSubmitStage(null);
      setUploadPercent(0);
    }
  };

  const handleFormError = () => {
    if (!token) {
      setShowAuthModal(true);
    }
  };

  const getFormError = (): string | null => {
    if (errors.currentFile?.message) {
      return typeof errors.currentFile.message === "string"
        ? errors.currentFile.message
        : "Please select a file to translate.";
    }
    if (errors.currentTargetLanguageId?.message) {
      return typeof errors.currentTargetLanguageId.message === "string"
        ? errors.currentTargetLanguageId.message
        : "Please select a target language.";
    }
    if (errors.currentSourceLanguageId?.message) {
      return typeof errors.currentSourceLanguageId.message === "string"
        ? errors.currentSourceLanguageId.message
        : "Please select a source language.";
    }
    return null;
  };


  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentFileObj) {
      setError("Please select a file to translate.");
      return;
    }


    if (error) {
      toaster.error(t("ups"));
      return;
    }

    if (!token) {
      // Save file to storage before showing auth modal
      await handleSaveFileBeforeAuth();
      setShowAuthModal(true);
      return;
    }

    // ensure profile is loaded and check email
    let profile = userProfile;
    if (!profile) {
      try {
        await fetchUserProfile();
      } catch (err) {
        console.error("Failed to fetch profile for email check", err);
      }
      profile = useUserStore.getState().userProfile;
    }

    if (profile && (!profile.email || profile.email.endsWith('@example.com'))) {
      setShowEmailModal(true);
      return;
    }

    handleSubmit(onSubmit, handleFormError)();
  };

  const handleNameConfirm = (editedItems: NameTranslationItem[]) => {
    setShowNameModal(false);
    const data = pendingTranslationData;
    setPendingTranslationData(null);
    if (!data) return;

    if (projectId) {
      const saved = pendingSavedNames;
      setPendingSavedNames([]);
      // Persist the newly confirmed names into the project glossary (non-blocking).
      // A name left out on purpose has no rendering to keep for the next document.
      const toSave = editedItems.filter((item) => item.translation.trim());
      if (toSave.length > 0) {
        saveProjectNames(projectId, toSave).catch((err) =>
          console.error("Failed to save project names:", err)
        );
      }
      // Translate with the full glossary: existing saved ∪ confirmed new.
      onSubmit(data, mergeNames(saved, editedItems));
    } else {
      onSubmit(data, editedItems);
    }
  };

  const handleNameSkip = () => {
    setShowNameModal(false);
    const data = pendingTranslationData;
    setPendingTranslationData(null);
    if (!data) return;

    if (projectId) {
      const saved = pendingSavedNames;
      setPendingSavedNames([]);
      // Skip adding the new names, but still apply the existing glossary.
      onSubmit(data, saved.map(stripId));
    } else {
      onSubmit(data, []);
    }
  };

  // Dismissing the modal (X / overlay / Esc) cancels without translating; the file stays loaded.
  const handleNameModalOpenChange = (open: boolean) => {
    if (isLoading) return;
    setShowNameModal(open);
    if (!open) {
      tryAnywayRef.current = false;
      setPendingTranslationData(null);
      setPendingSavedNames([]);
    }
  };

  // Runs the submit the scanned-PDF dialog asked for, once the formatted
  // format has rendered and so is what onSubmit sends.
  useEffect(() => {
    if (!resubmitAsFormatted || chosenFormat !== FORMATTED_DOCUMENT_FORMAT) return;
    setResubmitAsFormatted(false);
    if (lastFormData) void onSubmit(lastFormData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resubmitAsFormatted, chosenFormat]);

  return (
    <>
      <ScannedPdfDialog
        open={showScannedDialog}
        onOpenChange={setShowScannedDialog}
        onContinue={() => {
          setShowScannedDialog(false);
          setOutputFormat(FORMATTED_DOCUMENT_FORMAT);
          setResubmitAsFormatted(true);
        }}
        onTryAnyway={() => {
          setShowScannedDialog(false);
          if (!lastFormData) return;
          tryAnywayRef.current = true;
          void onSubmit(lastFormData);
        }}
      />
      {error && (
        <ErrorAlert
          message={error}
          onClose={() => setError(null)}
          onRetry={lastFormData ? () => {
            setError(null);
            // Retry with refresh session first
            const retry = async () => {
              try {
                // Refresh session first
                await fetchUserProfile();
                // Retry submission with last form data
                await onSubmit(lastFormData);
              } catch (error) {
                console.error("Retry failed:", error);
                setError("Failed to retry. Please try again.");
              }
            };
            retry();
          } : undefined}
          retryLabel={tButton('retry') || "Retry"}
        />
      )}
      {!activeJob && <OrderSourceBanner state={orderSource} linked={orderOfFile} />}
      <div className={translatedMarkdown ? "flex gap-8" : undefined}>
        <Card className="border-none flex-1 min-w-0 relative">
          <CardHeader className="px-4 sm:px-6">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Upload className="h-5 w-5" />
                  {t("title")}
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  {t("description")}
                </CardDescription>
                {projectId && projectName && !translatedMarkdown && (
                  <p className="text-sm text-accent-text font-medium mt-1">
                    {t("addingToProject", { name: projectName })}
                  </p>
                )}
              </div>
              {/* The name-detection toggle moved into the job panel's Names
                  block, where it has a title, a body and a visible glossary
                  count instead of a `title=` attribute no touch or keyboard
                  user could reach. */}
              {/* OCR Only Toggle - waishala */}
              {/* <div className="flex items-center gap-2">
                <Label
                  htmlFor="ocr-only-header"
                  className="text-sm font-medium cursor-pointer"
                >
                  {t("ocrOnly")}
                </Label>
                <button
                  type="button"
                  id="ocr-only-header"
                  role="switch"
                  aria-checked={isOcrOnly}
                  onClick={() => setIsOcrOnly(!isOcrOnly)}
                  className={`
                    relative inline-flex h-7 w-12 items-center rounded-full transition-colors
                    focus:outline-none focus:ring-2 focus:ring-suliko-default-color focus:ring-offset-2
                    ${isOcrOnly ? 'bg-suliko-default-color' : 'bg-gray-300 dark:bg-gray-600'}
                  `}
                >
                  <span
                    className={`
                      inline-block h-5 w-5 transform rounded-full bg-white transition-transform
                      ${isOcrOnly ? 'translate-x-6' : 'translate-x-1'}
                    `}
                  />
                </button>
              </div> */}
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <form onSubmit={handleFormSubmit}>
              {/* Unified select row: source, swap, target, model */}
              {!isOcrOnly && (
                <div className="flex flex-col sm:flex-row gap-2 md:gap-4 mb-4 items-stretch sm:items-end">
                  {/* Source language */}
                  <div className="flex-1 flex flex-col">
                    <span className="block text-xs text-muted-foreground mb-1">{t("sourceLanguage")}</span>
                    <LanguageSelect
                      value={currentSourceLanguageId}
                      onChange={setCurrentSourceLanguageId}
                      detectOption={tCommon("automaticDetection")}
                    />
                  </div>
                  {/* Swap button: centred between the stacked selects on
                      phones, bottom-aligned in the row from sm up. */}
                  <div className="flex justify-center sm:flex-col sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={t("swapLanguages")}
                      className="h-11 w-11 shrink-0 rounded-full border-2 hover:border-suliko-default-color hover:text-accent-text transition-colors"
                      disabled={currentSourceLanguageId === 0}
                      onClick={() => {
                        if (currentSourceLanguageId !== 0) {
                          const tempSource = currentSourceLanguageId;
                          const tempTarget = currentTargetLanguageId;
                          setCurrentSourceLanguageId(tempTarget);
                          setCurrentTargetLanguageId(tempSource);
                        }
                      }}
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                    </Button>
                  </div>
                  {/* Target language */}
                  <div className="flex-1 flex flex-col">
                    <span className="block text-xs text-muted-foreground mb-1">{t("targetLanguage")}</span>
                    <LanguageSelect
                      value={currentTargetLanguageId}
                      onChange={setCurrentTargetLanguageId}
                    />
                  </div>
                </div>
              )}
              {activeJob ? (
                <InProgressView
                  fileName={activeJob.fileName}
                  pageCount={prepared?.pageCount ?? null}
                  stage={job.stage}
                  sectionsDone={job.sectionsDone}
                  sectionsTotal={job.sectionsTotal}
                  busy={job.busy}
                  backupSections={job.backupSections}
                  chatId={activeJob.chatId}
                  failedMessage={job.outcome === "failed" ? job.message : null}
                />
              ) : translatedMarkdown ? (
                <>
                  <TranslationResultView
                    currentFile={currentFileObj!}
                    translatedMarkdown={translatedMarkdown}
                    onFileChange={handleFileChange}
                    onRemoveFile={handleRemoveFile}
                    onEdit={setTranslatedMarkdownWithoutZoomReset}
                    isSuggestionsLoading={suggestionsLoading}
                    isOcrOnly={isOcrOnly}
                    onOcrOnlyChange={setIsOcrOnly}
                  />
                </>
              ) : (
                /* Document column beside the job panel. The panel is a fixed
                   392px so the quote arithmetic stays put while the document
                   column absorbs the width. */
                <div className="flex flex-col items-start gap-6 lg:flex-row">
                  <div className="w-full min-w-0 lg:flex-1">
                    <DocumentUploadView
                      currentFile={currentFileObj}
                      onFileChange={handleFileChange}
                      onFileClick={handleFileClick}
                      onRemoveFile={handleRemoveFile}
                    />
                    {currentFileObj && (
                      <PageCountDisplay file={currentFileObj} />
                    )}
                  </div>

                  <aside className="flex w-full flex-col gap-4 lg:w-[392px] lg:shrink-0">
                    {!isOcrOnly && !watch("isSrt") && (
                      <DeliverableSelect value={chosenFormat} onChange={setOutputFormat} cloneAvailable={cloneAvailable} />
                    )}
                    {!isOcrOnly && !watch("isSrt") && (
                      <NamesBlock
                        enabled={nameDetectionEnabled}
                        onToggle={toggleNameDetection}
                        projectId={projectId}
                        projectName={projectName}
                        savedCount={projectId ? projectGlossaryCount : undefined}
                      />
                    )}
                    {!isOcrOnly && !watch("isSrt") && (
                      <InstructionsBlock value={instructions} onChange={setInstructions} />
                    )}
                    <QuoteBlock
                      pageCount={quotedPageCount}
                      balance={userProfile?.balance ?? 0}
                      submitLabel={
                        submitStage === "detectingNames"
                          ? t("submitStage.detectingNames")
                          : submitStage === "uploading"
                            ? uploadPercent > 0
                              ? t("submitStage.uploading", { percent: uploadPercent })
                              : t("submitStage.uploadingNoPercent")
                            : submitStage === "starting"
                              ? t("submitStage.starting")
                              : t("quote.translateCta", { count: quotedPageCount ?? 0 })
                      }
                      busy={submitStage !== null}
                      uploadPercent={submitStage === "uploading" ? uploadPercent : null}
                      hasFile={!!hasFile}
                      onSubmitDisabled={
                        isLoading || isDetectingNames || (token ? !hasFile : false)
                      }
                      etaMin={quoteEtaMin}
                      etaMax={quoteEtaMax}
                      pendingLabel={
                        isPreparing
                          ? preparePercent > 0
                            ? t("submitStage.uploading", { percent: preparePercent })
                            : t("submitStage.uploadingNoPercent")
                          : null
                      }
                    />
                  </aside>
                </div>
              )}

              {translatedMarkdown && (
                <TranslationSubmitButton
                  isLoading={isLoading || isDetectingNames}
                  hasResult={!!translatedMarkdown}
                  disabled={isLoading || isDetectingNames || (!token ? false : !hasFile)}
                  showShiftEnter={true}
                  formError={token ? getFormError() : null}
                  isHighlighted={isButtonHighlighted}
                  onTranslateMore={handleRemoveFile}
                />
              )}

              {/* OCR-only is one request with nothing to report, so it gets a bar that
                  does not pretend to know how far along it is. (Its toggle is switched
                  off in the header today.) Every other mode reports through the button
                  and the in-place job view. */}
              {isLoading && isOcrOnly && (
                <div className="mt-4" role="status" aria-live="polite">
                  <ProgressBar
                    indeterminate
                    value={0}
                    size="sm"
                    tone="brand"
                    label={t("progress.starting")}
                  />
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
      <NameReviewModal
        open={showNameModal}
        items={detectedNames}
        isSubmitting={isLoading}
        isProjectContext={!!projectId}
        onOpenChange={handleNameModalOpenChange}
        onConfirm={handleNameConfirm}
        onSkip={handleNameSkip}
      />
      {/* DISABLED: PageWarningModal - Splitting functionality is kept in repository but not used */}
      {/* <PageWarningModal
        isOpen={showPageWarning}
        onClose={() => setShowPageWarning(false)}
        pageCount={estimatedPageCount}
      /> */}
      {/* DISABLED: PageRangeSelector - Splitting functionality is kept in repository but not used */}
      {/* {realPageCount && realPageCount > 10 && (
        <PageRangeSelector
          isOpen={showPageRangeSelector}
          onClose={() => {
            setShowPageRangeSelector(false);
            // If no selection was made and modal is closed, don't block submission
            // User can reopen it if needed
          }}
          totalPages={realPageCount}
        />
      )} */}
      <EmailPromptModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        onProceed={() => {
          setShowEmailModal(false);
          router.push("/profile");
        }}
        onContinueAnyway={() => {
          setShowEmailModal(false);
          handleSubmit(onSubmit, handleFormError)();
        }}
      />

    </>
  );
};

export default DocumentTranslationCard;
