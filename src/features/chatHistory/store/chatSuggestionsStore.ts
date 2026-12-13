import { create } from 'zustand';
import { Suggestion } from '@/features/translation';

interface ChatSuggestionsState {
  suggestions: Suggestion[];
  suggestionsLoading: boolean;
  hasGeneratedMore: boolean;
  suggestionAccepted: boolean;
  focusedSuggestionId: string | null;
  /** How many times a card has been chosen: each one takes the reader to its text. */
  revealCount: number;
  hoveredSuggestionOriginalText: string | null;
  setSuggestions: (suggestions: Suggestion[]) => void;
  addSuggestions: (newSuggestions: Suggestion[]) => void;
  removeSuggestion: (id: string) => void;
  acceptSuggestion: (id: string) => void;
  updateSuggestionText: (id: string, newText: string) => void;
  setHasGeneratedMore: (value: boolean) => void;
  setFocusedSuggestionId: (id: string | null) => void;
  setSuggestionAccepted: (value: boolean) => void;
  setSuggestionsLoading: (value: boolean) => void;
  setHoveredSuggestionOriginalText: (text: string | null) => void;
  reset: () => void;
  revealSuggestion: (id: string) => void;
  /** Puts back a suggestion that was accepted or rejected, where it was. */
  restoreSuggestion: (suggestion: Suggestion, index: number) => void;
}

export const useChatSuggestionsStore = create<ChatSuggestionsState>()((set, get) => ({
  suggestions: [],
  suggestionsLoading: false,
  hasGeneratedMore: false,
  suggestionAccepted: false,
  focusedSuggestionId: null,
  revealCount: 0,
  hoveredSuggestionOriginalText: null,
  revealSuggestion: (id) => set((state) => ({ focusedSuggestionId: id, revealCount: state.revealCount + 1 })),
  restoreSuggestion: (suggestion, index) => set((state) => {
    if (state.suggestions.some((s) => s.id === suggestion.id)) return state;
    const suggestions = [...state.suggestions];
    suggestions.splice(index, 0, suggestion);
    return { suggestions };
  }),
  setSuggestions: (suggestions) => set({ suggestions }),
  addSuggestions: (newSuggestions) => set((state) => {
    const existingIds = new Set(state.suggestions.map(s => s.id));
    const uniqueNewSuggestions = newSuggestions.filter(s => !existingIds.has(s.id));
    const combined = [...state.suggestions, ...uniqueNewSuggestions];
    return { suggestions: combined.slice(0, 10) };
  }),
  removeSuggestion: (id) => set((state) => ({
    suggestions: state.suggestions.filter((s) => s.id !== id)
  })),
  acceptSuggestion: (id) => get().removeSuggestion(id),
  updateSuggestionText: (id, newText) => set((state) => ({
    suggestions: state.suggestions.map((s) => 
      s.id === id ? { ...s, suggestedText: newText } : s
    )
  })),
  setHasGeneratedMore: (value) => set({ hasGeneratedMore: value }),
  setFocusedSuggestionId: (id) => set({ focusedSuggestionId: id }),
  setSuggestionAccepted: (value) => set({ suggestionAccepted: value }),
  setSuggestionsLoading: (value) => set({ suggestionsLoading: value }),
  setHoveredSuggestionOriginalText: (text) => set({ hoveredSuggestionOriginalText: text }),
  reset: () => set({ 
    suggestions: [],
    hasGeneratedMore: false,
    suggestionAccepted: false,
    focusedSuggestionId: null,
    suggestionsLoading: false,
    hoveredSuggestionOriginalText: null,
  }),
}));


