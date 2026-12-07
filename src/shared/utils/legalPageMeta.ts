/**
 * The address a search engine should index for a page in a locale.
 *
 * It must be the address that answers 200 itself, not one that redirects:
 * suliko.ge and suliko.ai move to their www hosts (308, Vercel), and a bare path
 * moves to its locale prefix (middleware). A canonical or hreflang that points
 * at a redirect is a mixed signal, so every one of them comes from here.
 *
 * Georgian, Polish and Armenian live on www.suliko.ge, English on www.suliko.ai.
 * Each locale points at its own host, so the two domains (which serve every
 * locale) never compete for the same page.
 */
const HOST_GE = "https://www.suliko.ge";
const HOST_AI = "https://www.suliko.ai";

export const SITE_LOCALES = ["ka", "en", "pl", "hy"] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];

export function canonicalFor(locale: string, path: string): string {
  const lang: SiteLocale = (SITE_LOCALES as readonly string[]).includes(locale)
    ? (locale as SiteLocale)
    : "ka";
  const host = lang === "en" ? HOST_AI : HOST_GE;
  return `${host}/${lang}${path}`;
}

/**
 * hreflang alternates for one page: each listed locale points at its own
 * version of THIS page (never at another locale's home page), and x-default at
 * the Georgian one. List only the locales that really have the page in their
 * own language.
 */
export function languagesFor(
  path: string,
  locales: readonly SiteLocale[] = SITE_LOCALES,
): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = canonicalFor(l, path);
  languages["x-default"] = canonicalFor("ka", path);
  return languages;
}
