/**
 * Suliko is one product. suliko.ge (Georgian) and suliko.ai (English) serve the
 * same landing page at their bare address; only the default language differs.
 * /office and /translate are old addresses and redirect to it (next.config.ts).
 * What a person can use is decided by their tier (src/shared/entitlements.ts).
 */
export const PRODUCTS = ["office", "translate"] as const;
export type Product = (typeof PRODUCTS)[number];

/** Locales whose bare address (`suliko.ge`, `suliko.ai`, `suliko.ge/hy`) is the landing page. */
// "hy" switched off: only Georgian and English are served.
// const LANDING_LOCALES: readonly string[] = ["ka", "en", "hy"];
const LANDING_LOCALES: readonly string[] = ["ka", "en"];

export function hasLandingPage(locale: string): boolean {
  return LANDING_LOCALES.includes(locale);
}
