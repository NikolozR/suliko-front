"use client";
// The one PDF page renderer of the whole app (pdf.js, the top-level pdfjs-dist):
// Office's original beside a translation and Translate's previews both use it.

import { Loader2 } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { findAll, findText, type PdfBox, type TextRun } from "./findText";

/**
 * A piece of text to show on the page: drawn round and scrolled to. The first of `texts` found on
 * the page is marked; `occurrence` picks among repeats of it. A new `key` scrolls to it again.
 */
export interface PdfHighlight {
  key: string;
  page: number;
  texts: string[];
  occurrence?: number;
  /**
   * Where the text is, when known: left, top, right, bottom as shares of the page's width and height
   * from its top left. Marked as it is, without looking for the text.
   */
  box?: number[] | null;
}

/** A highlight's boxes, in CSS pixels from the page's top left. */
interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A page of the PDF, in the points a PDF is measured in. */
interface PageSize {
  width: number;
  height: number;
}

/** More pages than this are left to the browser's own viewer. */
const MAX_PAGES = 300;
/** Space around a page, in CSS pixels. */
const MARGIN = 12;
/** A page is drawn when it is within this distance of what is showing. */
const NEAR = "800px 0px";

/**
 * A PDF's pages, drawn here, one under the other, in a box that scrolls.
 *
 * The browser's own PDF viewer is a frame this page cannot read the position
 * of, and keeping the translation beside it in step needs exactly that. So the
 * pages are drawn with pdf.js into plain elements: the box's scroll position
 * is the original's, and what scrolls it can be followed.
 *
 * Only a picture of each page: no text to select. The original is read for
 * comparison, and downloaded when it has to be copied from. A PDF this cannot
 * open (a damaged or protected one, or a very long one) is given up on, and
 * the caller shows it in the browser's viewer instead.
 *
 * Pages are drawn when they come near, not all at once; each is the right
 * size from the start, so the box is as tall as it will be and a position in
 * it means the same thing before and after they are drawn.
 */
export function PdfPages({
  data,
  zoom,
  scrollerRef,
  onFailed,
  onLoaded,
  loadingLabel,
  highlight = null,
  onPageClick,
}: {
  data: ArrayBuffer;
  /** 1 fits the page to the box; more is larger, and scrolls sideways. */
  zoom: number;
  /** The box that scrolls, as it appears and disappears. */
  scrollerRef: (element: HTMLDivElement | null) => void;
  /** Stable, or the document is loaded again each time it changes. */
  onFailed: () => void;
  /** Told the number of pages once the PDF is open. */
  onLoaded?: (pages: number) => void;
  /** What shows while the PDF is opened. */
  loadingLabel: ReactNode;
  /** Text to mark on its page and bring into view. */
  highlight?: PdfHighlight | null;
  /** Told where on which page it was clicked, as shares of the page from its top left. */
  onPageClick?: (page: number, x: number, y: number) => void;
}) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const pages = useRef(new Map<number, HTMLDivElement>());
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<PageSize[] | null>(null);
  const [width, setWidth] = useState(0);
  // Read when the PDF opens, not a reason to open it again.
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      setBox(element);
      scrollerRef(element);
    },
    [scrollerRef],
  );

  useEffect(() => {
    let cancelled = false;
    let loading: { promise: Promise<PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        // Loaded when it is needed: pdf.js reaches for the browser at import.
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        // A copy: the worker takes the bytes it is given.
        loading = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) });
        const loaded = await loading.promise;
        if (loaded.numPages > MAX_PAGES) throw new Error("too many pages");
        const found: PageSize[] = [];
        for (let number = 1; number <= loaded.numPages; number += 1) {
          const page = await loaded.getPage(number);
          const view = page.getViewport({ scale: 1 });
          found.push({ width: view.width, height: view.height });
          page.cleanup();
        }
        if (cancelled) return;
        setPdf(loaded);
        setSizes(found);
        onLoadedRef.current?.(found.length);
      } catch {
        if (!cancelled) onFailed();
      }
    })();
    return () => {
      cancelled = true;
      void loading?.destroy();
    };
  }, [data, onFailed]);

  useEffect(() => {
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);

  const pageWidth = Math.max(160, Math.round((width - MARGIN * 2) * zoom));

  // Brought into view: the page at once, then the text itself once it is found on it.
  const reveal = useCallback(
    (page: number, top: number | null) => {
      const element = pages.current.get(page);
      if (!box || !element) return;
      // Measured on screen: offsetTop counts from whatever positioned element is above, not the box.
      const pageTop = element.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      const y = pageTop + (top ?? 0) - (top === null ? 8 : box.clientHeight * 0.3);
      box.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    },
    [box],
  );
  const highlightKey = highlight?.key;
  const highlightPage = highlight?.page;
  useEffect(() => {
    if (highlightPage && sizes) reveal(highlightPage, null);
  }, [highlightKey, highlightPage, sizes, reveal]);

  return (
    <div ref={attach} className="bg-muted/40 size-full overflow-auto">
      {pdf && sizes ? (
        <div className="flex w-max min-w-full flex-col items-center gap-3 p-3">
          {sizes.map((size, index) => (
            <PdfPage
              key={index}
              pdf={pdf}
              number={index + 1}
              size={size}
              width={pageWidth}
              root={box}
              highlight={highlight?.page === index + 1 ? highlight : null}
              onFound={reveal}
              onClick={onPageClick}
              holderRef={(element) => {
                if (element) pages.current.set(index + 1, element);
                else pages.current.delete(index + 1);
              }}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground flex size-full items-center justify-center gap-2 p-6 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {loadingLabel}
        </p>
      )}
    </div>
  );
}

function PdfPage({
  pdf,
  number,
  size,
  width,
  root,
  highlight,
  onFound,
  onClick,
  holderRef,
}: {
  pdf: PDFDocumentProxy;
  number: number;
  size: PageSize;
  /** The width it is drawn at, in CSS pixels. */
  width: number;
  root: HTMLElement | null;
  highlight: PdfHighlight | null;
  /** Told where on the page the highlight was found, to scroll to it. */
  onFound: (page: number, top: number) => void;
  onClick?: (page: number, x: number, y: number) => void;
  holderRef: (element: HTMLDivElement | null) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [spots, setSpots] = useState<Spot[]>([]);
  // The page's text, read once: what a highlight is looked for in.
  const runs = useRef<{ pdf: PDFDocumentProxy; items: Promise<TextRun[]> } | null>(null);
  const height = Math.round((width * size.height) / size.width);

  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      holder.current = element;
      holderRef(element);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Where the highlight is, in this page's pixels at the width it is drawn.
  const onFoundRef = useRef(onFound);
  onFoundRef.current = onFound;
  const highlightKey = highlight?.key;
  useEffect(() => {
    if (!highlight) {
      setSpots([]);
      return;
    }
    let cancelled = false;
    const height = (width * size.height) / size.width;
    const pad = 3;
    // Where the piece's original words were, when known. The translation is set in the same place
    // but runs longer or shorter, so the words themselves are looked for and this only says which
    // of them it is; marked as it is until they are found, and when they are not.
    const known = highlight.box && highlight.box.length === 4 ? highlight.box : null;
    const place = known
      ? {
          left: known[0] * width - pad,
          top: known[1] * height - pad,
          width: (known[2] - known[0]) * width + pad * 2,
          height: (known[3] - known[1]) * height + pad * 2,
        }
      : null;
    if (place) {
      setSpots([place]);
      onFoundRef.current(number, place.top);
    }
    (async () => {
      const page = await pdf.getPage(number);
      // Read again for a new PDF (made again after a correction).
      let read = runs.current;
      if (read?.pdf !== pdf) {
        read = runs.current = {
          pdf,
          items: page.getTextContent().then((content) => content.items.flatMap((item) => ("str" in item ? [item as TextRun] : []))),
        };
      }
      const items = await read.items;
      if (cancelled) return;
      const view = page.getViewport({ scale: width / size.width });
      const toSpots = (boxes: PdfBox[]) =>
        boxes.map((b) => {
          const [x1, y1, x2, y2] = view.convertToViewportRectangle([b.x, b.y, b.x + b.width, b.y + b.height]);
          return {
            left: Math.min(x1, x2) - pad,
            top: Math.min(y1, y2) - pad,
            width: Math.abs(x2 - x1) + pad * 2,
            height: Math.abs(y2 - y1) + pad * 2,
          };
        });
      let found: Spot[] = [];
      if (place) {
        // The copy of the words that overlaps where the piece is; the nearest when several do.
        const near = (spots: Spot[]) => {
          const margin = height * 0.02;
          const overlaps = spots.some(
            (s) =>
              s.left < place.left + place.width + margin &&
              s.left + s.width > place.left - margin &&
              s.top < place.top + place.height + margin &&
              s.top + s.height > place.top - margin,
          );
          if (!overlaps) return Infinity;
          const top = Math.min(...spots.map((s) => s.top));
          const left = Math.min(...spots.map((s) => s.left));
          return Math.hypot(top - place.top, left - place.left);
        };
        let best = Infinity;
        for (const boxes of findAll(items, highlight.texts[0] ?? "")) {
          const spots = toSpots(boxes);
          const distance = near(spots);
          if (distance < best) {
            best = distance;
            found = spots;
          }
        }
        if (found.length === 0) return;
      } else {
        let boxes = null;
        for (const text of highlight.texts) {
          boxes = findText(items, text, highlight.occurrence ?? 0) ?? findText(items, text);
          if (boxes) break;
        }
        found = toSpots(boxes ?? []);
      }
      setSpots(found);
      if (found.length > 0) onFoundRef.current(number, Math.min(...found.map((s) => s.top)));
    })().catch(() => {
      if (!cancelled) setSpots([]);
    });
    return () => {
      cancelled = true;
    };
    // The key says when it is a new highlight; the width when the page was drawn again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightKey, pdf, number, width, size.width]);

  useEffect(() => {
    const element = holder.current;
    if (!element || !root) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root,
      rootMargin: NEAR,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let drawing: { promise: Promise<void>; cancel: () => void } | null = null;
    (async () => {
      const page = await pdf.getPage(number);
      const target = canvas.current;
      if (cancelled || !target) return;
      // Sharp on a dense screen, without a canvas of a size no one needs.
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const view = page.getViewport({ scale: (width / size.width) * density });
      target.width = Math.floor(view.width);
      target.height = Math.floor(view.height);
      drawing = page.render({ canvas: target, viewport: view });
      try {
        await drawing.promise;
      } catch {
        // Cancelled by a resize or by leaving: the next draw replaces it.
      }
    })();
    return () => {
      cancelled = true;
      drawing?.cancel();
    };
  }, [near, pdf, number, width, size.width]);

  return (
    <div
      ref={attach}
      className={cn("relative shrink-0 bg-white shadow-sm ring-1 ring-black/10", onClick && "cursor-text")}
      style={{ width, height }}
      onClick={
        onClick
          ? (event) => {
              const area = event.currentTarget.getBoundingClientRect();
              onClick(number, (event.clientX - area.left) / area.width, (event.clientY - area.top) / area.height);
            }
          : undefined
      }
    >
      <canvas ref={canvas} className="block size-full" aria-label={String(number)} />
      {spots.map((spot, index) => (
        <span
          key={`${highlightKey}-${index}`}
          aria-hidden
          className="pdf-highlight pointer-events-none absolute rounded-[3px] bg-sky-400/20 ring-2 ring-sky-500/90 shadow-[0_0_0_4px_rgba(14,165,233,0.15)]"
          style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}
        />
      ))}
    </div>
  );
}
