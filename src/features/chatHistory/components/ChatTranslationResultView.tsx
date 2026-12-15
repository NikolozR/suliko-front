"use client";
import { ChangeEvent, useCallback, useRef, useEffect, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { generateLocalizedFilename, useTranslatedSuffix } from "@/shared/utils/filenameUtils";
import DocumentPreview from "@/features/translation/components/DocumentPreview";
import FileInfoDisplay from "@/features/translation/components/FileInfoDisplay";
import CopyButton from "@/features/translation/components/CopyButton";
import DownloadButton from "@/features/translation/components/DownloadButton";
import ChatSuggestionsPanel from './ChatSuggestionsPanel';
import SuggestionsJumpButton from "@/features/translation/components/SuggestionsJumpButton";
import TranslationEditor, { type TranslationEditorHandle } from "@/features/editor/TranslationEditor";
import { useRevealInEditor } from "@/features/translation/hooks/useRevealInEditor";
import { useChatSuggestionsStore } from "../store/chatSuggestionsStore";
import SentencePairsPanel from "./SentencePairsPanel";
import { Rows3 } from "lucide-react";
import { asHtmlText } from "../utils/sentences";
import { getSuggestionTarget } from "@/features/editor/suggestionTarget";
import { Button } from "@/features/ui/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/features/ui/components/ui/dialog";
import { FileText, File, Download, X, Eye, EyeOff,  FileDown, Maximize2, Check, Loader2, AlertCircle } from "lucide-react";
import React from "react";
import { getChatDocument, saveChatDocument, updateChatDocumentContent } from "../services/chatService";
import { SendToOrder, type OrderExportFormat } from "@/features/orders/components/SendToOrder";
import { translationAsHtml, wordBlob } from "@/features/translation/utils/wordPage";
import { originalPageSetup } from "@/features/translation/utils/originalPage";
import { NameMarksBanner, NameMarksWarning } from "@/features/translation/components/NameMarks";
import { NAME_LABEL, countNameMarks } from "@/features/translation/utils/nameMarks";

/**
 * The translation as HTML, as it stands now. The editor's own HTML where it is
 * up: the same content the user sees and what copy-paste into Word uses, so the
 * formatting is right. Otherwise what was loaded, converted if it is Markdown.
 */
function translationHtml(editor: TranslationEditorHandle | null, loaded: string): string {
  const editorHtml = editor?.getHTML();
  if (editorHtml && editorHtml !== "<p></p>") return editorHtml;
  return translationAsHtml(loaded);
}

interface ChatTranslationResultViewProps {
  chatId: string;
  currentFile: File | null;
  translatedMarkdown: string;
  onFileChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile?: () => void;
  onEdit: (content: string) => void;
  isSuggestionsLoading: boolean;
  /** The Word editor has saved a Word file for this translation that is still current: it opens from that. */
  hasSavedDocument?: boolean;
  /** The translation's language, for saving sentences to the library. */
  targetLanguageId?: number;
}

const ChatTranslationResultView: React.FC<ChatTranslationResultViewProps> = ({
  chatId,
  currentFile,
  translatedMarkdown,
  onFileChange,
  onRemoveFile,
  onEdit,
  isSuggestionsLoading,
  hasSavedDocument = false,
  targetLanguageId,
}) => {
  const tButton = useTranslations('TranslationButton');
  const t = useTranslations('DocumentTranslationCard');
  const tDownload = useTranslations('DownloadFormats');
  const tWord = useTranslations('WordEditor');
  // The full-screen button is the Word editor's: shown once it is the one in use.
  const [editorEngine, setEditorEngine] = useState<"loading" | "word" | "simple" | "unavailable">("loading");
  const translatedSuffix = useTranslatedSuffix();
  const documentPreviewRef = useRef<HTMLDivElement>(null);
  const markdownPreviewRef = useRef<HTMLDivElement>(null);
  const isScrolling = useRef(false);
  const editorRef = useRef<TranslationEditorHandle>(null) as RefObject<TranslationEditorHandle>;
  // The Word editor scrolls its own pages; the simple editor is scrolled by the box around it.
  const [wordScroller, setWordScroller] = useState<HTMLElement | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  // Names the translation could not read: red marks the translator fills in before delivering.
  const nameMarks = countNameMarks(translatedMarkdown);
  const [showNameMarks, setShowNameMarks] = useState(false);
  const [namesWarning, setNamesWarning] = useState(false);
  // The editor's own text is the latest; the prop can lag behind a keystroke.
  const marksNow = () => countNameMarks(translationHtml(editorRef.current, translatedMarkdown));
  const openDownload = () => (marksNow() > 0 ? setNamesWarning(true) : setShowDownloadModal(true));
  const [hideOriginalDocument, setHideOriginalDocument] = useState(false);
  type DownloadFormatOption = { value: string; label: string; extension: string; icon: React.ReactNode };
  const [downloadedFormat, setDownloadedFormat] = useState<DownloadFormatOption | null>(null);
  // Saved as the person works: a moment after an edit, with no time limit. What the header says.
  const [saveState, setSaveState] = useState<"idle" | "pending" | "saving" | "saved" | "failed">("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const { hoveredSuggestionOriginalText, suggestions, focusedSuggestionId, revealCount } = useChatSuggestionsStore();
  // What the editor marks: the card pointed at, or else the one last chosen.
  const markedText =
    hoveredSuggestionOriginalText ?? suggestions.find((s) => s.id === focusedSuggestionId)?.originalText ?? null;
  const suggestionsPanelRef = useRef<HTMLDivElement>(null);
  useRevealInEditor(markdownPreviewRef, revealCount);

  const isOriginalFileSrt = () => {
    const fileExtension = currentFile?.name.split('.').pop()?.toLowerCase();
    return fileExtension === 'srt';
  };

  useEffect(() => {
    const documentContainer =
      documentPreviewRef.current?.querySelector(".overflow-y-auto");
    const markdownContainer =
      wordScroller ?? markdownPreviewRef.current?.querySelector(".overflow-y-auto");

    if (!documentContainer || !markdownContainer || !translatedMarkdown) return;

    const syncScroll = (source: Element, target: Element, event: Event) => {
      if (isScrolling.current) return;
      event.preventDefault();

      isScrolling.current = true;
      requestAnimationFrame(() => {
        const sourceEl = source as HTMLElement;
        const targetEl = target as HTMLElement;
        const sourceScrollPercent =
          sourceEl.scrollTop / (sourceEl.scrollHeight - sourceEl.clientHeight);
        const targetScrollMax = targetEl.scrollHeight - targetEl.clientHeight;
        targetEl.scrollTop = sourceScrollPercent * targetScrollMax;
        isScrolling.current = false;
      });
    };

    const handleDocumentScroll = (e: Event) =>
      syncScroll(documentContainer, markdownContainer, e);
    const handleMarkdownScroll = (e: Event) =>
      syncScroll(markdownContainer, documentContainer, e);

    documentContainer.addEventListener("scroll", handleDocumentScroll);
    markdownContainer.addEventListener("scroll", handleMarkdownScroll);

    return () => {
      documentContainer.removeEventListener("scroll", handleDocumentScroll);
      markdownContainer.removeEventListener("scroll", handleMarkdownScroll);
    };
  }, [translatedMarkdown, wordScroller]);


  /**
   * Saved to the translation's chat. The Word editor's document goes as the Word file with the
   * HTML written beside it, so it opens again as it was left; the simple editor's as HTML.
   */
  const saveToChat = async (): Promise<void> => {
    const word = editorRef.current?.toDocx();
    if (word) {
      await saveChatDocument(chatId, translationHtml(editorRef.current, translatedMarkdown), await word);
      return;
    }
    await updateChatDocumentContent(chatId, translatedMarkdown);
  };

  const saveToChatRef = useRef(saveToChat);
  saveToChatRef.current = saveToChat;

  /**
   * The PDF. From the Word file, by the server, where the Word editor is in use: laid out as Word
   * lays it out, not a picture of a web page. From the HTML here when there is no Word file, or
   * when the server cannot (a licence it does not have, a busy minute).
   */
  const pdfBlob = async (name: string): Promise<Blob> => {
    const made = editorRef.current?.toPdf();
    if (made) {
      try {
        return await made;
      } catch (error) {
        console.warn("The server could not make the PDF; making it here.", error);
      }
    }
    const { generatePdfBlobFromHtml } = await import("@/features/translation/utils/html2pdf-client");
    return generatePdfBlobFromHtml(translationHtml(editorRef.current, translatedMarkdown), name);
  };

  /** Saves now, telling the header how it went. */
  const saveNow = useCallback(async () => {
    setSaveState("saving");
    try {
      await saveToChatRef.current();
      setSavedAt(new Date());
      setSaveState("saved");
    } catch {
      setSaveState("failed");
    }
  }, []);

  // An edit is saved about two seconds after the person stops typing. The first text is what
  // was opened, not an edit.
  const openedText = useRef<string | null>(null);
  useEffect(() => {
    if (!translatedMarkdown) return;
    if (openedText.current === null) {
      openedText.current = translatedMarkdown;
      return;
    }
    if (translatedMarkdown === openedText.current && saveState === "idle") return;
    setSaveState("pending");
    const timer = window.setTimeout(() => void saveNow(), 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [translatedMarkdown, saveNow]);

  // Leaving with an edit not saved yet: the browser asks first.
  useEffect(() => {
    if (saveState !== "pending" && saveState !== "saving" && saveState !== "failed") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  const saveStatus =
    saveState === "idle" ? null : (
      <span
        role="status"
        aria-live="polite"
        className={`flex items-center gap-1 text-xs whitespace-nowrap ${saveState === "failed" ? "text-destructive" : "text-muted-foreground"}`}
      >
        {saveState === "failed" ? (
          <>
            <AlertCircle className="h-3.5 w-3.5" aria-hidden />
            {tButton("saveFailed")}
            <button type="button" onClick={() => void saveNow()} className="ml-1 underline underline-offset-2">
              {tButton("retry")}
            </button>
          </>
        ) : saveState === "saved" && savedAt ? (
          <>
            <Check className="h-3.5 w-3.5" aria-hidden />
            {/* Short beside the title (the header row holds the actions too): the words on
                wide screens, always for screen readers and in the tooltip. */}
            <span className="hidden 2xl:inline">
              {tButton("savedAt", { time: savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) })}
            </span>
            <span className="2xl:hidden" aria-hidden title={tButton("savedAt", { time: savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) })}>
              {savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span className="sr-only 2xl:hidden">
              {tButton("savedAt", { time: savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) })}
            </span>
          </>
        ) : (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            <span className="hidden 2xl:inline">{tButton("saving")}</span>
            <span className="sr-only 2xl:hidden">{tButton("saving")}</span>
          </>
        )}
      </span>
    );

  // const formatTime = (totalSeconds: number) => {
  //   const minutes = Math.floor(totalSeconds / 60);
  //   const seconds = totalSeconds % 60;
  //   const mm = String(minutes).padStart(2, "0");
  //   const ss = String(seconds).padStart(2, "0");
  //   return `${mm}:${ss}`;
  // };

  /** The translation as one file, for the bureau's order it was made for. */
  const buildForOrder = async (format: OrderExportFormat, sourceName: string): Promise<globalThis.File> => {
    // `File` in this module is the icon of that name.
    const DomFile = globalThis.File;
    const name = generateLocalizedFilename(sourceName, format, translatedSuffix);
    if (format === "srt") return new DomFile([translatedMarkdown], name, { type: "text/srt" });
    const html = translationHtml(editorRef.current, translatedMarkdown);
    if (format === "docx") {
      // The Word editor writes the Word file itself; the simple editor's HTML is put in one.
      const blob = (await editorRef.current?.toDocx()) ?? (await wordBlob(html, await originalPageSetup(currentFile)));
      return new DomFile([blob], name, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
    }
    return new DomFile([await pdfBlob(name)], name, { type: "application/pdf" });
  };

  useEffect(() => {
    if (!downloadedFormat) return;
    const triggerDownload = async () => {
      const fileType = downloadedFormat.value;
      const originalFileName = currentFile?.name || "document";
      const fileName = generateLocalizedFilename(originalFileName, fileType, translatedSuffix);
      if (["txt", "md", "srt"].includes(fileType)) {
        const text = translatedMarkdown.replace(/<[^>]+>/g, "");
        const blob = new Blob([text], { type: fileType === "md" ? "text/markdown" : fileType === "srt" ? "text/srt" : "text/plain" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (fileType === "docx") {
        const blob =
          (await editorRef.current?.toDocx()) ??
          (await wordBlob(translationHtml(editorRef.current, translatedMarkdown), await originalPageSetup(currentFile)));
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (fileType === "pdf") {
        try {
          const made = editorRef.current?.toPdf();
          let sent = false;
          if (made) {
            try {
              const blob = await made;
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = fileName;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              sent = true;
            } catch (error) {
              console.warn("The server could not make the PDF; making it here.", error);
            }
          }
          if (!sent) {
            const htmlContent = translationHtml(editorRef.current, translatedMarkdown);
            const { generatePdfFromHtml } = await import("@/features/translation/utils/html2pdf-client");
            await generatePdfFromHtml(htmlContent, fileName);
          }
        } catch (err) {
          console.error("PDF export failed:", err);
          alert("Failed to generate PDF");
        }
      }

      setDownloadedFormat(null);
    };
    triggerDownload();
  }, [downloadedFormat, translatedMarkdown, currentFile, translatedSuffix]);

  // "Sentence by sentence": the translation's sentences under the original's, over the original's column.
  const [pairsOpen, setPairsOpen] = useState(false);
  const tPairs = useTranslations('SentencePairs');
  const applySentence = useCallback(
    (find: string, replacement: string) => {
      // The Word editor changes its own document; the simple editor's document is the HTML.
      const word = getSuggestionTarget();
      if (word) return word.replace(find, replacement) !== null;
      const html = translationHtml(editorRef.current, translatedMarkdown);
      const from = asHtmlText(find);
      if (!html.includes(from)) return false;
      onEdit(html.replaceAll(from, asHtmlText(replacement)));
      return true;
    },
    [translatedMarkdown, onEdit],
  );

  return (
    <>
      <SendToOrder chatId={chatId} build={buildForOrder} />
      <div className={hideOriginalDocument ? "relative" : "relative md:flex gap-4 lg:gap-6 xl:gap-8"}>
        {!hideOriginalDocument && (
          <div className="relative w-full mb-6 md:mb-0 md:flex-[0.95] min-w-0">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-border/40">
              <div className="font-semibold text-foreground text-sm md:text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                {t('originalDocument')}
              </div>
              <div className="flex items-center gap-2">
                {!isOriginalFileSrt() && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPairsOpen(true)}
                    aria-pressed={pairsOpen}
                    title={tPairs('openHint')}
                  >
                    <Rows3 className="h-4 w-4 sm:mr-1.5" aria-hidden />
                    <span className="hidden sm:inline">{tPairs('open')}</span>
                    <span className="sr-only sm:hidden">{tPairs('open')}</span>
                  </Button>
                )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setHideOriginalDocument(true)}
                className="transition-all duration-200"
                title={t('hideOriginal')}
              >
                <EyeOff className="h-4 w-4" />
              </Button>
              </div>
            </div>
            {pairsOpen && (
              <SentencePairsPanel
                chatId={chatId}
                targetLanguageId={targetLanguageId}
                getHtml={() => translationHtml(editorRef.current, translatedMarkdown)}
                apply={applySentence}
                onClose={() => setPairsOpen(false)}
              />
            )}
            <div
              className="min-h-[300px] h-[50vh] md:h-[calc(100vh-256px)] md:max-h-[calc(100vh-256px)] flex flex-col w-full"
              ref={documentPreviewRef}
            >
              <div className="space-y-4 h-full flex flex-col">
                {/* Above the document: Change and Delete in reach without scrolling past it. */}
                {currentFile && (
                  <FileInfoDisplay
                    file={currentFile}
                    onFileChange={onFileChange as (event: ChangeEvent<HTMLInputElement>) => void}
                    onRemoveFile={onRemoveFile as () => void}
                    id="file-upload-change-split"
                  />
                )}
                <div className="flex-1 min-h-0">
                  {currentFile ? (
                    <DocumentPreview file={currentFile} />
                  ) : (
                    <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                      {t('originalUnavailable')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <SuggestionsJumpButton
          count={suggestions.length}
          targetRef={suggestionsPanelRef}
          sideBySideAt={hideOriginalDocument ? null : "md"}
        />

        <div className={hideOriginalDocument ? "w-full" : "w-full md:flex-[1.05] min-w-0"}>
          <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-border/40 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="font-semibold text-foreground text-sm md:text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                {t('translatedText')}
              </div>
              {saveStatus}
              {/* {remainingSeconds > 0 ? (
                <span className={`text-xs flex items-center gap-1 px-2 py-0.5 rounded-full ${remainingSeconds <= 120
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 font-medium animate-pulse"
                  : "text-muted-foreground"
                  }`}>
                  <Clock className="h-3 w-3" />
                  {formatTime(remainingSeconds)}
                </span>
              ) : (
                <span className="text-xs flex items-center gap-1 font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400">
                  <AlertTriangle className="h-3 w-3" />
                  {t('editorTimeExpired')}
                </span>
              )} */}
              {hideOriginalDocument && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setHideOriginalDocument(false)}
                  className="transition-all duration-200"
                  title={t('showOriginal')}
                >
                  <Eye className="h-4 w-4" />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {isOriginalFileSrt() ? (
                <DownloadButton
                  content={translatedMarkdown}
                  size="sm"
                  variant="outline"
                  fileType="srt"
                  label={tButton('download')}
                />
              ) : (
                <>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={openDownload}
                    className="suliko-default-bg text-white transition-all duration-200 hover:opacity-90"
                    title={tButton('download')}
                    aria-label={tButton('download')}
                  >
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:ml-1.5 sm:inline">{tButton('download')}</span>
                  </Button>
                  <CopyButton
                    content={translatedMarkdown}
                    size="sm"
                    variant="outline"
                    label={tButton('copy')}
                    copiedLabel={tButton('copied')}
                    iconOnly
                  />
                  {editorEngine === "word" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => editorRef.current?.openFullScreen()}
                      title={`${tWord("fullScreen")}: ${tWord("hint")}`}
                      aria-label={tWord("fullScreen")}
                    >
                      <Maximize2 className="h-4 w-4" />
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
          <NameMarksBanner count={nameMarks} shown={showNameMarks} onToggle={() => setShowNameMarks((on) => !on)} />
          <div className="min-h-[300px] h-[70dvh] md:h-[calc(100vh-256px)] md:max-h-[calc(100vh-256px)] overflow-y-auto scroll-mt-20" ref={markdownPreviewRef}>
            <TranslationEditor
              ref={editorRef}
              translatedMarkdown={translatedMarkdown}
              onChange={onEdit}
              hoveredText={markedText ?? (showNameMarks && nameMarks > 0 ? NAME_LABEL : null)}
              highlightKey={revealCount}
              file={currentFile}
              forceSimple={isOriginalFileSrt()}
              onScroller={setWordScroller}
              openDocument={hasSavedDocument ? () => getChatDocument(chatId) : undefined}
              className="h-full"
              hideHeader
              onEngine={setEditorEngine}
              fullScreenTitle={currentFile?.name}
              renderOriginal={currentFile ? () => <DocumentPreview file={currentFile} /> : undefined}
              fullScreenActions={
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={openDownload}
                    className="suliko-default-bg text-white hover:opacity-90"
                    aria-label={tButton('download')}
                  >
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:ml-1.5 sm:inline">{tButton('download')}</span>
                  </Button>
                  {saveStatus}
                </>
              }
            />
          </div>
        </div>
      </div>
      <div className="mt-6 pt-4 border-t border-border/40" ref={suggestionsPanelRef}>
        <ChatSuggestionsPanel isSuggestionsLoading={isSuggestionsLoading} />
      </div>
      <NameMarksWarning
        open={namesWarning}
        onOpenChange={setNamesWarning}
        count={namesWarning ? marksNow() : 0}
        onDownload={() => setShowDownloadModal(true)}
      />
      <Dialog open={showDownloadModal} onOpenChange={setShowDownloadModal}>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">{tDownload('chooseFormat')}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2 mt-2">
            {[
              { value: "pdf", label: tDownload("pdfDocument"), extension: "pdf", icon: <FileDown className="w-4 h-4 text-red-500 dark:text-red-400" /> },
              { value: "docx", label: tDownload("wordDocument"), extension: "docx", icon: <File className="w-4 h-4 text-blue-500 dark:text-blue-400" /> },
              { value: "txt", label: tDownload("textFile"), extension: "txt", icon: <FileText className="w-4 h-4 text-muted-foreground" /> },
            ].map(format => (
              <Button
                key={format.value}
                variant="outline"
                className="flex items-center gap-3 justify-start h-11 rounded-xl border-border/60 hover:border-primary/30 hover:bg-muted/50 transition-all"
                onClick={() => {
                  setShowDownloadModal(false);
                  setDownloadedFormat(format);
                }}
              >
                {format.icon}
                <span className="text-sm">{format.label}</span>
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute top-2 right-2"
            onClick={() => setShowDownloadModal(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ChatTranslationResultView;


