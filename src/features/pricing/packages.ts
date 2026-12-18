/** What each one-time package costs and gives. Pay as you go is 1 GEL a credit. */
export const PACKAGES = {
  starter: { pages: 100, price: 30 },
  professional: { pages: 500, price: 125 },
} as const;

export const PAY_AS_YOU_GO_PER_PAGE = 1;

/**
 * Credits a document of `pages` pages costs. Must match CreditPricing.CreditsForPages in the
 * API, which is what actually charges: the first 100 pages cost 1 credit each, pages 101-250
 * cost 2, and pages beyond that cost 3. The tier applies to one document, not to a running total.
 */
export const creditsForPages = (pages: number): number => {
  const n = Math.max(1, Math.floor(pages));
  const first = Math.min(n, 100);
  const second = Math.max(0, Math.min(n, 250) - 100);
  const third = Math.max(0, n - 250);
  return first + second * 2 + third * 3;
};

/** What a package saves, in GEL, against buying the same pages one by one. */
export const savingsGel = (p: { pages: number; price: number }) =>
  Math.max(0, p.pages * PAY_AS_YOU_GO_PER_PAGE - p.price);

/** The plans a link to /price may name in `?plan=`. */
export const PLAN_KEYS = ["starter", "professional", "payAsYouGo"] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export const isPlanKey = (value: string | null): value is PlanKey =>
  PLAN_KEYS.some((key) => key === value);
