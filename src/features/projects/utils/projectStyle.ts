/**
 * A project's colour, from its id, so it stays the same on every visit and device.
 * Class names are written out in full for Tailwind to find them.
 */
export interface ProjectTone {
  tile: string;
  pill: string;
  bar: string;
}

const TONES: readonly ProjectTone[] = [
  { tile: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300", pill: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300", bar: "bg-blue-500" },
  { tile: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300", pill: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300", bar: "bg-teal-500" },
  { tile: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300", pill: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300", bar: "bg-violet-500" },
  { tile: "bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300", pill: "bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300", bar: "bg-orange-500" },
  { tile: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300", pill: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300", bar: "bg-amber-500" },
  { tile: "bg-pink-50 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300", pill: "bg-pink-50 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300", bar: "bg-pink-500" },
];

export function projectTone(id: string): ProjectTone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return TONES[hash % TONES.length];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "today", "3 days ago", "2 weeks ago", "5 months ago", in the page's language. */
export function relativeDay(iso: string, locale: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY_MS));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (days < 7) return rtf.format(-days, "day");
  if (days < 30) return rtf.format(-Math.round(days / 7), "week");
  if (days < 365) return rtf.format(-Math.round(days / 30), "month");
  return rtf.format(-Math.round(days / 365), "year");
}
