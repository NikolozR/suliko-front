"use client";

import { ArrowRight, Check, FileText } from "lucide-react";
import { useTranslations } from "next-intl";

/** Widths (% of the page) of the lines on the page, the same on both sides: the layout is kept. */
const LINES = [60, 88, 74, 88, 46];
const LOOP_S = 8;
const FILL_START = 30;
const FILL_STEP = 7;
const FILL_LEN = 6;

/**
 * A few seconds on a loop that say what Suliko does: a document comes in, the
 * same page fills in on the other side line by line, a tick says it is ready to
 * download. CSS only; with reduced motion it shows the finished state, still.
 * Keyframes are built per line so every line resets at the same moment of the loop.
 */
const CSS = `
.wm-a{animation-duration:${LOOP_S}s;animation-iteration-count:infinite;animation-timing-function:ease-out}
.wm-src{animation-name:wm-src}
.wm-dst{animation-name:wm-dst}
.wm-arrow{animation-name:wm-arrow}
.wm-tick{animation-name:wm-tick}
.wm-s1{animation-name:wm-s1}.wm-s2{animation-name:wm-s2}.wm-s3{animation-name:wm-s3}
.wm-line{transform-origin:left center}
@keyframes wm-src{0%{opacity:0;transform:translateY(-10px)}8%,94%{opacity:1;transform:none}100%{opacity:0;transform:none}}
@keyframes wm-dst{0%,24%{opacity:0}30%,94%{opacity:1}100%{opacity:0}}
@keyframes wm-arrow{0%,14%{opacity:0;transform:translateX(-6px)}22%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes wm-tick{0%,70%{opacity:0;transform:scale(0)}76%{opacity:1;transform:scale(1.15)}80%,94%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1)}}
@keyframes wm-s1{0%,3%{opacity:.4}6%,26%{opacity:1}30%,100%{opacity:.4}}
@keyframes wm-s2{0%,27%{opacity:.4}31%,68%{opacity:1}72%,100%{opacity:.4}}
@keyframes wm-s3{0%,70%{opacity:.4}74%,94%{opacity:1}100%{opacity:.4}}
${LINES.map((_, i) => {
  const s = FILL_START + i * FILL_STEP;
  return `.wm-l${i}{animation-name:wm-l${i}}@keyframes wm-l${i}{0%,${s}%{transform:scaleX(0)}${s + FILL_LEN}%,94%{transform:scaleX(1)}98%,100%{transform:scaleX(0)}}`;
}).join("")}
@media (prefers-reduced-motion:reduce){.wm-a{animation:none!important}}
`;

function Page({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative h-28 w-24 rounded-lg border border-border bg-card p-3 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export default function WelcomeAnimation() {
  const t = useTranslations("WelcomeModal");

  return (
    <div role="img" aria-label={t("animLabel")} className="rounded-xl bg-muted/50 px-4 py-5">
      <style>{CSS}</style>
      <div className="flex items-center justify-center gap-4" aria-hidden="true">
        <Page className="wm-a wm-src">
          <FileText className="mb-2 size-4 text-muted-foreground" />
          <div className="space-y-2">
            {LINES.map((w, i) => (
              <div key={i} className="h-1.5 rounded-full bg-muted-foreground/30" style={{ width: `${w}%` }} />
            ))}
          </div>
        </Page>

        <ArrowRight className="wm-a wm-arrow size-5 shrink-0 text-muted-foreground" />

        <Page className="wm-a wm-dst">
          <FileText className="mb-2 size-4 text-primary" />
          <div className="space-y-2">
            {LINES.map((w, i) => (
              <div
                key={i}
                className={`wm-a wm-line wm-l${i} h-1.5 rounded-full bg-primary/70`}
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
          <span className="wm-a wm-tick absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-green-500 text-white shadow">
            <Check className="size-3.5" />
          </span>
        </Page>
      </div>

      <ol className="mt-4 flex justify-center gap-2 text-xs font-medium text-foreground" aria-hidden="true">
        {(["stepUpload", "stepTranslate", "stepDownload"] as const).map((key, i) => (
          <li key={key} className={`wm-a wm-s${i + 1} flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1`}>
            <span className="flex size-4 items-center justify-center rounded-full bg-primary/15 text-[10px] text-primary">
              {i + 1}
            </span>
            {t(key)}
          </li>
        ))}
      </ol>
    </div>
  );
}
