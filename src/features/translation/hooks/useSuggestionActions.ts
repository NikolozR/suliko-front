import { useState, useMemo } from "react";
import { getSuggestionTarget, useSuggestionTarget } from "@/features/editor/suggestionTarget";
import { ApplySuggestionResponse, Suggestion } from "../types/types.Translation";

interface DocumentSnapshot {
  translatedMarkdown: string;
  chatId: string;
  targetLanguageId: number;
}

/** Takes a change back. False when the text has since been changed by hand, and is left as is. */
export type Undo = () => boolean;

interface SuggestionActionsConfig {
  suggestions: Suggestion[];
  translatedMarkdown: string;
  removeSuggestion: (id: string) => void;
  restoreSuggestion: (suggestion: Suggestion, index: number) => void;
  updateSuggestionText: (id: string, newText: string) => void;
  setSuggestionAccepted: (val: boolean) => void;
  focusedSuggestionId: string | null;
  setFocusedSuggestionId: (id: string | null) => void;
  setTranslatedMarkdown: (text: string) => void;
  getDocumentState: () => DocumentSnapshot;
}

export function useSuggestionActions({
  suggestions,
  translatedMarkdown,
  removeSuggestion,
  restoreSuggestion,
  updateSuggestionText,
  setSuggestionAccepted,
  focusedSuggestionId,
  setFocusedSuggestionId,
  setTranslatedMarkdown,
  getDocumentState,
}: SuggestionActionsConfig) {
  const [loadingSuggestionId, setLoadingSuggestionId] = useState<string | null>(null);

  // In the Word editor a suggestion is found in its document (a quote that runs across bold
  // or a link still matches); in the simple editor it is found in the HTML.
  const wordEditor = useSuggestionTarget();
  const exactMatchIds = useMemo(
    () => new Set(
      suggestions
        .filter((s) => s.originalText && (wordEditor ? wordEditor.has(s.originalText) : translatedMarkdown.includes(s.originalText)))
        .map((s) => s.id)
    ),
    [suggestions, translatedMarkdown, wordEditor]
  );

  /** Takes the suggestion off the list; the returned function puts it back. */
  const dismiss = (id: string): (() => void) => {
    const index = suggestions.findIndex((sg) => sg.id === id);
    const suggestion = suggestions[index];
    removeSuggestion(id);
    if (focusedSuggestionId === id) setFocusedSuggestionId(null);
    return () => restoreSuggestion(suggestion, index);
  };

  const handleRejectSuggestion = (id: string): Undo => {
    const restore = dismiss(id);
    return () => {
      restore();
      return true;
    };
  };

  /** Applies the suggestion. Null when it could not be applied. */
  const handleAcceptSuggestion = async (id: string): Promise<Undo | null> => {
    setLoadingSuggestionId(id);
    try {
      const s = suggestions.find((sg) => sg.id === id)!;
      const { translatedMarkdown: currentContent, chatId, targetLanguageId } = getDocumentState();

      const accepted = (revert: Undo): Undo => {
        const restore = dismiss(id);
        setSuggestionAccepted(true);
        return () => {
          if (!revert()) return false;
          restore();
          return true;
        };
      };
      // The page's text is put back only if nobody has changed it in the meantime.
      const replaceContent = (next: string): Undo => {
        setTranslatedMarkdown(next);
        return accepted(() => {
          if (getDocumentState().translatedMarkdown !== next) return false;
          setTranslatedMarkdown(currentContent);
          return true;
        });
      };

      // The Word editor changes its own document (the page hears of it from the editor), which
      // keeps what the person has done to its layout. A quote it cannot find (the model may
      // know where it is) goes on to the ways below, and the document is opened again from the
      // result.
      const word = getSuggestionTarget();
      const revert = word?.replace(s.originalText, s.suggestedText);
      if (revert) return accepted(revert);

      if (currentContent.includes(s.originalText)) {
        return replaceContent(currentContent.replaceAll(s.originalText, s.suggestedText));
      }

      const { applySuggestion } = await import(
        "@/features/translation/services/suggestionsService"
      );
      const data: ApplySuggestionResponse = await applySuggestion({
        chatId,
        outputLanguageId: targetLanguageId,
        targetLanguageId,
        editedOriginalText: s.originalText,
        editedSuggestedText: s.suggestedText,
        suggestion: s,
        currentDocumentContent: currentContent,
      });
      return data.success ? replaceContent(data.updatedContent) : null;
    } catch (error) {
      console.error("Error applying suggestion:", error);
      return null;
    } finally {
      setLoadingSuggestionId(null);
    }
  };

  const handleTextChange = (id: string, newText: string) => {
    updateSuggestionText(id, newText);
  };

  return {
    loadingSuggestionId,
    exactMatchIds,
    handleAcceptSuggestion,
    handleRejectSuggestion,
    handleTextChange,
  };
}
