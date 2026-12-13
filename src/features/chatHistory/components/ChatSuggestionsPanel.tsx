import { Sparkles, Loader2 } from "lucide-react";
import { useState } from "react";
import { useChatSuggestionsStore } from "../store/chatSuggestionsStore";
import { useChatEditingStore } from "../store/chatEditingStore";
import { LoadingSpinner } from "@/features/ui/components/loading";
import { useTranslations } from "next-intl";
import { useSuggestionActions } from "@/features/translation/hooks/useSuggestionActions";
import { uiOutputLanguageId } from "@/features/translation/utils/outputLanguage";
import { SuggestionList } from "@/features/translation/components/SuggestionList";

interface ChatSuggestionsPanelProps {
  isSuggestionsLoading: boolean;
}

const ChatSuggestionsPanel: React.FC<ChatSuggestionsPanelProps> = ({ isSuggestionsLoading }) => {
  const {
    suggestions,
    removeSuggestion,
    restoreSuggestion,
    revealSuggestion,
    revealCount,
    updateSuggestionText,
    setSuggestionAccepted,
    focusedSuggestionId,
    setFocusedSuggestionId,
    setHoveredSuggestionOriginalText,
  } = useChatSuggestionsStore();

  const {
    translatedMarkdown,
    setTranslatedMarkdownWithoutZoomReset,
    jobId,
    currentTargetLanguageId,
    chatId,
    isTranslating,
    setJobId,
  } = useChatEditingStore();

  const [isGettingSuggestions, setIsGettingSuggestions] = useState(false);
  const [suggestionsNotAvailable, setSuggestionsNotAvailable] = useState(false);
  // The review ran to the end and found nothing to improve.
  const [reviewedClean, setReviewedClean] = useState(false);
  const t = useTranslations();

  const {
    loadingSuggestionId,
    exactMatchIds,
    handleAcceptSuggestion,
    handleRejectSuggestion,
    handleTextChange,
  } = useSuggestionActions({
    suggestions,
    translatedMarkdown,
    removeSuggestion,
    restoreSuggestion,
    updateSuggestionText,
    setSuggestionAccepted,
    focusedSuggestionId,
    setFocusedSuggestionId,
    setTranslatedMarkdown: setTranslatedMarkdownWithoutZoomReset,
    getDocumentState: () => {
      const s = useChatEditingStore.getState();
      return { translatedMarkdown: s.translatedMarkdown, chatId: s.chatId, targetLanguageId: s.currentTargetLanguageId };
    },
  });

  const handleGetSuggestions = async () => {
    if (!jobId || isGettingSuggestions) return;
    setIsGettingSuggestions(true);
    setSuggestionsNotAvailable(false);
    setReviewedClean(false);
    try {
      const [{ settingUpChatSuggestions }, { regenerateSuggestions }] = await Promise.all([
        import("@/features/chatHistory/utils/settingUpSuggestions"),
        import("@/features/translation/services/suggestionsService"),
      ]);

      const fetchResult = await settingUpChatSuggestions(jobId);
      if (fetchResult === "success") return;

      if (!chatId || !currentTargetLanguageId) {
        setSuggestionsNotAvailable(true);
        return;
      }

      let reviewJobId = jobId;
      try {
        const started = await regenerateSuggestions({
          jobId,
          chatId,
          targetLanguageId: currentTargetLanguageId,
          // The reader's language, not the translation's.
          outputLanguageId: uiOutputLanguageId(),
        });
        // An older translation's job has expired, so the review runs on a new one.
        reviewJobId = started.jobId;
        if (reviewJobId !== jobId) setJobId(reviewJobId);
      } catch {
        setSuggestionsNotAvailable(true);
        return;
      }

      const outcome = await settingUpChatSuggestions(reviewJobId, { waitForNew: true });
      if (outcome === "nothing") setReviewedClean(true);
    } catch {
      // suggestions remain empty — user can retry
    } finally {
      setIsGettingSuggestions(false);
    }
  };

  if (!jobId) return null;

  const showSpinner = (isTranslating || isSuggestionsLoading) && suggestions.length === 0;

  return (
    <div className="mt-6">
      <SuggestionList
        suggestions={suggestions}
        foundIds={exactMatchIds}
        loadingId={loadingSuggestionId}
        selectedId={focusedSuggestionId}
        revealCount={revealCount}
        onAccept={handleAcceptSuggestion}
        onReject={handleRejectSuggestion}
        onTextChange={handleTextChange}
        onHover={setHoveredSuggestionOriginalText}
        onReveal={revealSuggestion}
      >
        {showSpinner ? (
          <div className="flex justify-center items-center py-8">
            <LoadingSpinner size="md" variant="primary" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              {suggestionsNotAvailable
                ? t("SuggestionsPanel.suggestionsNotAvailable", { default: "Suggestions are not available for this document." })
                : reviewedClean
                  ? t("SuggestionsPanel.nothingToSuggest", { default: "The translation looks good. There is nothing to suggest." })
                  : t("SuggestionsPanel.noSuggestions", { default: "No suggestions available." })
              }
            </p>
            {!suggestionsNotAvailable && (
              <button
                type="button"
                onClick={handleGetSuggestions}
                disabled={isGettingSuggestions}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGettingSuggestions ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("SuggestionsPanel.generating", { default: "Generating..." })}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {reviewedClean
                      ? t("SuggestionsPanel.checkAgain", { default: "Check again" })
                      : t("SuggestionsPanel.getSuggestions", { default: "Get Suggestions" })}
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </SuggestionList>
    </div>
  );
};

export default ChatSuggestionsPanel;
