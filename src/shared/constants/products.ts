/**
 * Suliko is two products under one domain:
 *
 *  - Suliko Office (`/office`): the translation management system for bureaus.
 *    The app itself lives at office.suliko.ge; this site hosts its landing page.
 *  - Suliko Translate (`/translate`): document translation for everyone else,
 *    the editor, the notary service and the blog.
 *
 * The bare site address belongs to neither. In the locales with a landing page it
 * shows that page, in front of both; elsewhere it sends visitors on to HOME_PRODUCT.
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

/** Where the bare address of a locale without a landing page sends a visitor. */
export const HOME_PRODUCT: Product = "office";
