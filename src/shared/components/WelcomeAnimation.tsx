"use client";

import { ArrowLeftRight, Building2, FileText, Stamp } from "lucide-react";
import { useTranslations } from "next-intl";

const LOOP_S = 9;

/**
 * One contract page with a slider that glides across it: behind the slider's soft
 * edge the English becomes Georgian, the layout (heading, table, stamp) staying put,
 * then it glides back. One custom property, --p, drives the slider, the reveal mask
 * and the "Original" tag, so they cannot drift apart. CSS only; with reduced motion
 * it rests at the halfway point. Browsers without @property animate it in one jump,
 * which is the old hard cut, not a broken page.
 *
 * Every text box has the same fixed height in both languages, so a longer Georgian
 * line never moves anything and nothing is clipped.
 */
const CSS = `
@property --p{syntax:'<percentage>';inherits:true;initial-value:0%}
.wm-doc{--p:0%;animation:wm-p ${LOOP_S}s infinite cubic-bezier(.65,0,.35,1)}
.wm-ka{-webkit-mask-image:linear-gradient(90deg,#000 calc(var(--p) - 7%),transparent var(--p));mask-image:linear-gradient(90deg,#000 calc(var(--p) - 7%),transparent var(--p))}
.wm-slider{left:min(var(--p),100%);animation:wm-sl ${LOOP_S}s infinite}
.wm-tag{opacity:0;animation:wm-tag ${LOOP_S}s infinite}
@keyframes wm-p{0%,8%{--p:0%}50%,58%{--p:107%}100%{--p:0%}}
@keyframes wm-sl{0%,8%{opacity:0}16%,50%{opacity:1}58%,100%{opacity:0}}
@keyframes wm-tag{0%,12%{opacity:1}22%,86%{opacity:0}96%,100%{opacity:1}}
@media (prefers-reduced-motion:reduce){.wm-doc{animation:none;--p:50%}.wm-tag{animation:none;opacity:1}.wm-slider{animation:none}}
`;

const EN = {
  title: "SERVICE AGREEMENT",
  p1: "This Agreement is made between the Client and the Contractor.",
  p2: "1. The Contractor shall translate the documents listed in Annex 1.",
  cells: ["Payment", "10 business days", "Delivery", "5 business days"],
  signed: "Signed:",
  date: "Date:",
};
const KA = {
  title: "მომსახურების ხელშეკრულება",
  p1: "წინამდებარე ხელშეკრულება დადებულია დამკვეთსა და მენარდეს შორის.",
  p2: "1. მენარდე ვალდებულია თარგმნოს დანართ 1-ში ჩამოთვლილი დოკუმენტები.",
  cells: ["გადახდა", "10 სამუშაო დღე", "მიწოდება", "5 სამუშაო დღე"],
  signed: "ხელმოწერა:",
  date: "თარიღი:",
};

function Layer({ text, className = "", accent = false }: { text: typeof EN; className?: string; accent?: boolean }) {
  return (
    <div className={`absolute inset-0 px-5 py-4 text-xs leading-4 ${accent ? "text-emerald-950 dark:text-emerald-50" : "text-slate-900 dark:text-slate-50"} ${
        accent ? "bg-gradient-to-br from-emerald-50 to-sky-50 dark:from-emerald-950 dark:to-sky-950" : "bg-slate-50 dark:bg-slate-900"
      } ${className}`}>
      <div className="mb-3.5 flex h-[22px] items-center gap-2.5">
        <div
          className={`flex size-[22px] shrink-0 items-center justify-center rounded-md ${
            accent ? "bg-emerald-500 text-white" : "bg-slate-500/20 text-slate-700 dark:text-slate-300"
          }`}
        >
          <Building2 className="size-3.5" />
        </div>
        <h4 className={`text-[13px] font-medium tracking-wide ${accent ? "text-emerald-700 dark:text-emerald-300" : "text-slate-900 dark:text-slate-100"}`}>{text.title}</h4>
      </div>
      <p className="mb-3 h-12">{text.p1}</p>
      <p className="mb-3 h-12">{text.p2}</p>
      <div className={`mb-4 grid grid-cols-2 rounded-md border ${accent ? "border-emerald-300/60 bg-white/60 dark:border-emerald-800 dark:bg-white/5" : "border-slate-300/70 bg-white/50 dark:border-slate-800 dark:bg-white/5"}`}>
        {text.cells.map((cell, i) => (
          <div
            key={i}
            className={`box-border flex h-8 items-center px-2 ${
              i % 2 === 0
                ? accent ? "border-r border-inherit text-emerald-700/80 dark:text-emerald-300/80" : "border-r border-inherit text-slate-700/80 dark:text-slate-300/80"
                : accent
                  ? "font-medium text-emerald-700 dark:text-emerald-300"
                  : "font-medium text-slate-800 dark:text-slate-200"
            } ${i >= 2 ? "border-t border-inherit" : ""}`}
          >
            {cell}
          </div>
        ))}
      </div>
      <div className={`flex items-end justify-between ${accent ? "text-emerald-700 dark:text-emerald-300" : "text-slate-700 dark:text-slate-300"}`}>
        <span className="w-24">{text.signed}</span>
        <div className={`flex size-8 -rotate-12 items-center justify-center rounded-full border-[1.5px] border-current ${
            accent ? "text-emerald-600 opacity-70" : "text-slate-600 opacity-70"
          }`}>
          <Stamp className="size-4" />
        </div>
        <span className="w-24 text-right">{text.date}</span>
      </div>
    </div>
  );
}

export default function WelcomeAnimation() {
  const t = useTranslations("WelcomeModal");

  return (
    <div role="img" aria-label={t("animLabel")} className="rounded-xl bg-muted/50 p-4">
      <style>{CSS}</style>
      <div className="mb-2.5 flex items-center justify-between text-xs text-muted-foreground" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <FileText className="size-3.5" /> contract.pdf
        </span>
        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-medium text-primary">EN → KA</span>
      </div>

      <div
        aria-hidden="true"
        className="wm-doc relative h-[300px] overflow-hidden rounded-[10px] border border-border shadow-sm"
      >
        <Layer text={EN} />
        <Layer text={KA} accent className="wm-ka" />

        <div className="wm-slider absolute inset-y-0 -ml-px w-0.5 bg-emerald-500">
          <div className="absolute inset-y-0 right-0.5 w-[70px] bg-gradient-to-r from-transparent to-emerald-500/25" />
          <div className="absolute left-1/2 top-1/2 flex size-[30px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_5px] shadow-emerald-500/25">
            <ArrowLeftRight className="size-4" />
          </div>
        </div>

        <span className="wm-tag absolute right-2 top-2 rounded-full bg-slate-500/20 px-2 py-0.5 text-[11px] font-medium text-slate-800 dark:text-slate-200">
          {t("animOriginal")}
        </span>
      </div>
    </div>
  );
}
