"use client";

import type { ReactNode } from "react";

import { cn } from "@office/shared/lib/utils";

import type { Tone } from "./format";

/** Small parts every console screen uses. */

const TONES: Record<Tone, string> = {
  ok: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  bad: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  info: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  plain: "bg-muted text-muted-foreground",
};

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-block rounded-full px-2 py-px text-[13px] font-medium whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  );
}

export function Delta({ text, tone }: { text: string; tone: "up" | "down" | "same" }) {
  return (
    <span
      className={cn(
        "text-[13px] font-semibold tabular-nums",
        tone === "up" && "text-emerald-700 dark:text-emerald-400",
        tone === "down" && "text-red-700 dark:text-red-400",
        tone === "same" && "text-muted-foreground",
      )}
    >
      {text}
    </span>
  );
}

/** A tiny line of a series, for a figure card. */
export function Spark({ values }: { values: (number | null)[] }) {
  const v = values.map((x) => x ?? 0);
  const max = Math.max(...v, 1);
  const points = v.map((n, i) => `${((i / Math.max(v.length - 1, 1)) * 100).toFixed(1)},${(26 - (n / max) * 24).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="mt-1 h-7 w-full" aria-hidden="true">
      <polyline fill="none" stroke="var(--suliko-default-color)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" points={points} />
    </svg>
  );
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("bg-card border-border min-w-0 rounded-xl border", className)}>
      {title && (
        <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {action && <div className="ml-auto text-sm">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** A filter chip with its count. */
export function Chip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm pointer-coarse:h-11",
        on ? "border-suliko-default-color bg-suliko-default-color/10 text-suliko-default-color font-semibold" : "border-border bg-card hover:bg-accent",
      )}
    >
      {label}
      {count !== undefined && <span className={cn("tabular-nums", on ? "" : "text-muted-foreground")}>{count.toLocaleString("en-US")}</span>}
    </button>
  );
}

/** A plain figure: a label over a big number. */
export function Figure({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="bg-card border-border min-w-0 rounded-xl border px-4 py-3">
      <div className="text-muted-foreground text-[13.5px]">{label}</div>
      <div className="text-[22px] leading-tight font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-muted-foreground mt-0.5 text-[13px]">{sub}</div>}
    </div>
  );
}

export function Avatar({ name, size = 30 }: { name: string; size?: number }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className="bg-suliko-default-color/10 text-suliko-default-color grid flex-none place-items-center rounded-full font-semibold"
      style={{ width: size, height: size, fontSize: size > 36 ? 15 : 13 }}
      aria-hidden="true"
    >
      {letters || "?"}
    </span>
  );
}

export function ErrorLine({ error }: { error: Error | null }) {
  if (!error) return null;
  return <p className="text-destructive px-4 py-3 text-sm">{error.message}</p>;
}

export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="bg-muted h-8 animate-pulse rounded-md motion-reduce:animate-none" />
      ))}
    </div>
  );
}

/** The page's heading row. */
export function PageHead({ title, note, children }: { title: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-[1_1_300px]">
        <h1 className="text-[clamp(22px,2.4vw,30px)] leading-tight font-bold tracking-tight">{title}</h1>
        {note && <p className="text-muted-foreground mt-1 text-[14.5px]">{note}</p>}
      </div>
      {children}
    </div>
  );
}
