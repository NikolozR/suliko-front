"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/**
 * The PowerPoint page's picture while a deck is being translated: a small editor window with a slide
 * rail. Each slide is put together piece by piece, then every text box is picked in turn (a selection
 * frame with handles), its text changes language and the box settles to the new length. Then the
 * next slide. Decorative only: the real progress is the stage list and the bar under it.
 */

type Box = { from: string; to: string };

const SLIDES: { kind: "title" | "bullets" | "chart"; boxes: Box[] }[] = [
  {
    kind: "title",
    boxes: [
      { from: "Annual report 2026", to: "წლიური ანგარიში 2026" },
      { from: "Board of Directors", to: "დირექტორთა საბჭო" },
    ],
  },
  {
    kind: "bullets",
    boxes: [
      { from: "Our goals", to: "ჩვენი მიზნები" },
      { from: "Grow revenue", to: "შემოსავლის ზრდა" },
      { from: "Итоги года", to: "წლის შედეგები" },
      { from: "New markets", to: "ახალი ბაზრები" },
    ],
  },
  {
    kind: "chart",
    boxes: [
      { from: "Results", to: "შედეგები" },
      { from: "Revenue by quarter", to: "შემოსავალი კვარტლების მიხედვით" },
    ],
  },
];

const BUILD = 0.55;            // s: the pieces fly into place
const TURN = 0.55;             // s: each text box's turn
const HOLD = 1.1;              // s: the finished slide stays a moment
const slideSeconds = (boxes: number) => BUILD + boxes * TURN + HOLD;

const vars = (v: Record<string, string | number>) => v as CSSProperties;

function TextBox({ box, turn, className }: { box: Box; turn: number; className?: string }) {
  return (
    <span className={cn("pptx-box", className)} style={vars({ "--d": `${BUILD + turn * TURN}s` })}>
      <span className="pptx-from">{box.from}</span>
      <span className="pptx-to">{box.to}</span>
    </span>
  );
}

/** A piece that slides into place from slightly off (`dx`, `dy` in px). */
function Piece({ order, dx = 0, dy = 0, className, children }: { order: number; dx?: number; dy?: number; className?: string; children?: ReactNode }) {
  return (
    <div className={cn("pptx-piece", className)} style={vars({ "--e": `${order * 0.08}s`, "--dx": `${dx}px`, "--dy": `${dy}px` })}>
      {children}
    </div>
  );
}

function Slide({ index }: { index: number }) {
  const { kind, boxes } = SLIDES[index];
  if (kind === "title") {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-[8%]">
        <Piece order={0} dx={-18} className="h-1 w-10 rounded-full bg-teal-500" />
        <Piece order={1} dy={10}>
          <TextBox box={boxes[0]} turn={0} className="text-[15px] font-semibold sm:text-lg" />
        </Piece>
        <Piece order={2} dy={10}>
          <TextBox box={boxes[1]} turn={1} className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs" />
        </Piece>
        <Piece order={3} dx={30} className="pptx-ring absolute -right-6 -top-8 h-28 w-28 rounded-full border-[3px] border-teal-400/50" />
      </div>
    );
  }
  if (kind === "bullets") {
    return (
      <div className="flex h-full flex-col gap-2 px-[7%] pt-[6%]">
        <Piece order={0} dx={-14}>
          <TextBox box={boxes[0]} turn={0} className="text-sm font-semibold sm:text-base" />
        </Piece>
        <div className="flex flex-1 gap-3">
          <ul className="flex flex-1 flex-col gap-1.5 pt-1">
            {boxes.slice(1).map((box, i) => (
              <Piece key={i} order={i + 1} dx={-10} className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <TextBox box={box} turn={i + 1} className="text-[11px] sm:text-xs" />
              </Piece>
            ))}
          </ul>
          <Piece order={4} dx={24} className="pptx-picture mb-[8%] w-[38%] self-stretch rounded-md" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col gap-1.5 px-[7%] pt-[6%]">
      <Piece order={0} dy={-8}>
        <TextBox box={boxes[0]} turn={0} className="text-sm font-semibold sm:text-base" />
      </Piece>
      <div className="flex flex-1 items-end gap-[6%] px-[6%] pb-1">
        {[38, 55, 47, 78].map((h, i) => (
          <span key={i} className="pptx-bar flex-1 rounded-t-sm" style={vars({ "--h": `${h}%`, "--e": `${0.1 + i * 0.07}s` })} />
        ))}
      </div>
      <Piece order={3} dy={6} className="mb-[5%] self-center">
        <TextBox box={boxes[1]} turn={1} className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-[11px]" />
      </Piece>
    </div>
  );
}

function Thumb({ index, state }: { index: number; state: "done" | "now" | "next" }) {
  const { kind } = SLIDES[index];
  return (
    <div
      className={cn(
        "pptx-thumb relative aspect-video w-full rounded-[3px] border bg-white p-[6px] transition-all duration-300 dark:bg-slate-900",
        state === "now" ? "border-sky-500 ring-2 ring-sky-500/30" : "border-border/70",
        state === "next" && "opacity-60"
      )}
    >
      <span className="absolute -left-3.5 top-0 text-[9px] tabular-nums text-muted-foreground">{index + 1}</span>
      {kind === "title" && (
        <div className="flex h-full flex-col justify-center gap-[3px]">
          <span className="h-[3px] w-2/3 rounded-full bg-slate-400/70" />
          <span className="h-[2px] w-1/3 rounded-full bg-slate-300/70 dark:bg-slate-600" />
        </div>
      )}
      {kind === "bullets" && (
        <div className="flex h-full flex-col gap-[3px]">
          <span className="h-[3px] w-1/2 rounded-full bg-slate-400/70" />
          <div className="flex flex-1 gap-[3px]">
            <div className="flex flex-1 flex-col gap-[3px]">
              {[0, 1, 2].map((i) => <span key={i} className="h-[2px] w-4/5 rounded-full bg-slate-300/70 dark:bg-slate-600" />)}
            </div>
            <span className="pptx-picture w-2/5 rounded-[2px]" />
          </div>
        </div>
      )}
      {kind === "chart" && (
        <div className="flex h-full flex-col gap-[3px]">
          <span className="h-[3px] w-1/3 rounded-full bg-slate-400/70" />
          <div className="flex flex-1 items-end gap-[3px] px-1">
            {[40, 60, 50, 85].map((h, i) => <span key={i} className="flex-1 bg-sky-500/60" style={{ height: `${h}%` }} />)}
          </div>
        </div>
      )}
      {state === "done" && <span className="pptx-done absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />}
    </div>
  );
}

export function PptxWorkingAnimation() {
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const current = SLIDES[step % SLIDES.length];
    const id = window.setTimeout(() => setStep((s) => s + 1), slideSeconds(current.boxes.length) * 1000);
    return () => window.clearTimeout(id);
  }, [step]);

  const index = step % SLIDES.length;
  const lap = Math.floor(step / SLIDES.length);

  return (
    <div className={cn("pptx-window overflow-hidden rounded-xl border border-border/60 bg-muted/40", still && "pptx-still")} aria-hidden="true">
      <div className="flex items-center gap-1.5 border-b border-border/60 px-3 py-1.5">
        <span className="h-2 w-2 rounded-full bg-red-400/70" />
        <span className="h-2 w-2 rounded-full bg-amber-400/70" />
        <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
        <span className="ml-auto flex gap-1">
          {[10, 16, 12].map((w, i) => <span key={i} className="h-1.5 rounded-full bg-muted-foreground/20" style={{ width: w }} />)}
        </span>
      </div>
      <div className="flex gap-3 p-3">
        <div className="hidden w-16 shrink-0 flex-col gap-2 pl-3 sm:flex">
          {SLIDES.map((_, i) => (
            <Thumb key={i} index={i} state={i === index ? "now" : i < index || lap > 0 ? "done" : "next"} />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            key={still ? "still" : step}
            className="pptx-stage relative aspect-video overflow-hidden rounded-md bg-white text-slate-800 shadow-sm ring-1 ring-black/5 dark:bg-slate-900 dark:text-slate-100 dark:ring-white/10"
          >
            <Slide index={index} />
          </div>
        </div>
      </div>
    </div>
  );
}
