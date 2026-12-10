"use client";

import dynamic from "next/dynamic";
import ScrollToTop from "@/shared/components/ScrollToTop";

// Needs the browser (timers, local storage), so it skips server rendering.
const BookDemoBubble = dynamic(() => import("@/shared/components/BookDemoBubble"), {
  ssr: false,
});

/** The landing page's client-only helpers: back to top, demo bubble. */
export default function LandingClientExtras() {
  return (
    <>
      <ScrollToTop />
      <BookDemoBubble />
    </>
  );
}
