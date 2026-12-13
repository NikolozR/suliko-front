import { useEffect, useRef, type RefObject } from "react";

/**
 * Brings the translated text on screen when a suggestion card is chosen. The editor itself
 * scrolls to the quoted words; this moves the page to the editor.
 */
export function useRevealInEditor(editorBox: RefObject<HTMLElement | null>, revealCount: number) {
  const seen = useRef(revealCount);
  useEffect(() => {
    if (revealCount === seen.current) return;
    seen.current = revealCount;
    const element = editorBox.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    if (box.top >= 64 && box.bottom <= window.innerHeight) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }, [editorBox, revealCount]);
}
