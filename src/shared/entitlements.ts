/**
 * What each tier of Suliko includes, in one place.
 *
 * The tiers stack: each one has everything the one before it has.
 *
 *   free < starter20 < starter50 < freelancer < bureau
 *
 * (Pay-as-you-go is a way of paying for translation pages, not a rung of this
 * ladder: it has the same features as "free".)
 *
 * The screens ask `can(tier, feature)` and nothing else; no screen compares
 * tier names. This file is UX only. The backends still refuse what a tier does
 * not include (Office's API masks permissions by plan), so a wrong answer here
 * can show a lock that should not be there or a link that bounces, never open
 * data.
 */

export const TIERS = ["free", "starter20", "starter50", "freelancer", "bureau"] as const;
export type Tier = (typeof TIERS)[number];

/** Rank of a tier on the ladder; a higher rank includes every lower one. */
export function tierRank(tier: Tier): number {
  return TIERS.indexOf(tier);
}

/** What a person with no subscription is on. */
export const DEFAULT_TIER: Tier = "free";

/**
 * The features that are not simply "everyone". Keys are the sidebar modules'
 * addresses (office/shared/config/navigation.ts) so the sidebar needs no
 * second list.
 */
export const FEATURE_MIN_TIER = {
  dashboard: "freelancer",
  translations: "freelancer",
  clients: "freelancer",
  calculator: "freelancer",
  finances: "freelancer",
  translators: "bureau",
  notaries: "bureau",
  notifications: "bureau",
  reports: "bureau",
  users: "bureau",
} as const satisfies Record<string, Tier>;

export type Feature = keyof typeof FEATURE_MIN_TIER;

export function isGatedFeature(value: string): value is Feature {
  return Object.prototype.hasOwnProperty.call(FEATURE_MIN_TIER, value);
}

/** The lowest tier that includes this feature. */
export function minTierFor(feature: Feature): Tier {
  return FEATURE_MIN_TIER[feature];
}

/** Whether a tier includes the feature. */
export function can(tier: Tier, feature: Feature): boolean {
  return tierRank(tier) >= tierRank(FEATURE_MIN_TIER[feature]);
}

/**
 * The tier as the API spells it (payg, starter20, starter50, freelancer,
 * bureau) to this file's: "payg" is the Free rung. Null for a name that is not
 * a tier, or none at all.
 */
export function tierFromApi(value: string | null | undefined): Tier | null {
  const name = value?.trim().toLowerCase();
  if (name === "payg") return "free";
  return TIERS.includes(name as Tier) ? (name as Tier) : null;
}

/** The API's spelling of a tier (see tierFromApi). */
export function tierToApi(tier: Tier): string {
  return tier === "free" ? "payg" : tier;
}

/**
 * The tier of an account, from what the Office API reports as its plan. Only a
 * fallback for when suliko.ge's own record of the tier is not at hand: it
 * cannot tell Starter 20 or 50 from Free.
 * Translator subscriptions (Starter 20 / 50) will come from the Suliko
 * account's own record; until they exist everyone without an Office plan is
 * "free".
 */
export function tierFromOfficePlan(plan: string | null | undefined): Tier {
  return plan === "bureau" ? "bureau" : plan === "freelancer" ? "freelancer" : DEFAULT_TIER;
}

/**
 * Display prices in GEL per month. Freelancer is final (199: it includes everything in
 * Professional, which is 125 GEL once, plus the office tools); the others are placeholders
 * until final pricing is set.
 */
export const TIER_PRICE_GEL: Record<Tier, number | null> = {
  free: null,
  starter20: 20,
  starter50: 50,
  freelancer: 199,
  bureau: 299,
};
