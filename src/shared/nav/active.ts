import { moduleOfClean } from "../../office/i18n/office-path.ts";

/**
 * Which entry of the one sidebar the address belongs to. Read from the raw
 * address, so it answers the same on Translate's screens and on Office's:
 *
 *   /ka/document         -> translate "/text"
 *   /ka/translations/9   -> translate "/history" (a translation's result)
 *   /ka/orders/12        -> office "translations"
 *   /app/ka/orders/12    -> the same (an old address answered in place)
 */
export type ActiveEntry = { half: "translate" | "office"; href: string };

/** Address segment -> the sidebar entry it belongs to, where the two differ. */
const TRANSLATE_ENTRIES: Record<string, string> = {
  text: "/text",
  document: "/text",
  assignments: "/assignments",
  projects: "/projects",
  templates: "/templates",
  library: "/library",
  history: "/history",
  translations: "/history",
  help: "/help",
  feedback: "/feedback",
};

export function activeEntry(pathname: string | null | undefined): ActiveEntry | null {
  const match = /^(\/app)?\/[a-z]{2}(?:\/(.*))?$/.exec(pathname ?? "");
  const rest = match?.[2];
  if (!rest) return null;

  const clean = moduleOfClean(rest);
  if (clean) return { half: "office", href: clean.module };

  const segment = rest.split(/[/?#]/)[0];
  if (!match[1] && segment in TRANSLATE_ENTRIES) return { half: "translate", href: TRANSLATE_ENTRIES[segment] };
  return { half: "office", href: segment };
}
