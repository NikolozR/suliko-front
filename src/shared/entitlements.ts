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
 * Which record decides a person's tier: the tier on their suliko.ge account
 * (set in the admin console), or the plan of the Office workspace they are
 * signed in to. The sidebar, its locks and "Your plan" in the upgrade window
 * all follow this one line. The other record is used only when this one says
 * nothing.
 */
export const TIER_SOURCE: "suliko" | "office" = "suliko";

/** The person's tier, by TIER_SOURCE. Without an Office session there is no `officePlan`. */
export function accountTier(
  { sulikoTier, officePlan }: { sulikoTier?: string | null; officePlan?: string | null },
  source: "suliko" | "office" = TIER_SOURCE,
): Tier {
  const suliko = tierFromApi(sulikoTier);
  const office = officePlan ? tierFromOfficePlan(officePlan) : null;
  return (source === "suliko" ? (suliko ?? office) : (office ?? suliko)) ?? DEFAULT_TIER;
}

/** How the sidebar shows a module: a link, a link-less row with a lock, or not at all. */
export type ModuleAccess = "open" | "locked" | "hidden";

/**
 * A module for someone signed in to an Office workspace. `granted`: the Office
 * API lets them use it there.
 *
 * In a bureau, what Office grants is never locked, whatever the person's own
 * tier: its staff are on the bureau's plan. A personal workspace is different:
 * see `personalWorkspaceTier`.
 */
export function workspaceModuleAccess(
  module: string,
  { granted, officePlan, tier }: { granted: boolean; officePlan: string; tier: Tier },
): ModuleAccess {
  if (granted) return "open";
  if (!isGatedFeature(module)) return "hidden";
  // The workspace's plan has it, so it is the person's role that does not.
  if (can(tierFromOfficePlan(officePlan), module)) return "hidden";
  // The person's own tier has it, but this workspace's plan does not: no lock
  // on something they pay for. Office still decides when it is opened.
  return can(tier, module) ? "open" : "locked";
}

/** The tier from which someone's own workspace has any Office modules at all. */
const WORKSPACE_MIN_TIER: Tier = "freelancer";

/** Whether a tier is below every Office module: pay as you go and the Starters. */
export function hasNoModules(tier: Tier): boolean {
  return tierRank(tier) < tierRank(WORKSPACE_MIN_TIER);
}

/**
 * The tier a personal workspace works on: the person's own.
 *
 * Office puts every personal account on its Freelancer plan, paid or not, so
 * its answer alone would give the Freelancer modules to people on pay as you
 * go. That only tops up translation pages; the modules come with the plan.
 *
 * `reading` is what is known of the Suliko tier: `signedOut` when there is no
 * usable suliko.ge sign-in to read it with (no modules), `unavailable` when
 * suliko.ge did not answer (Office's plan stands, so that an outage never
 * locks out someone who pays).
 */
export function personalWorkspaceTier(
  reading: { sulikoTier: string | null } | "signedOut" | "unavailable",
  officePlan: string,
  source: "suliko" | "office" = TIER_SOURCE,
): Tier {
  if (source === "office" || reading === "unavailable") return tierFromOfficePlan(officePlan);
  if (reading === "signedOut") return DEFAULT_TIER;
  return accountTier({ sulikoTier: reading.sulikoTier, officePlan }, source);
}

/** The tier-gated module an Office permission belongs to, by the permission's prefix. */
const PERMISSION_FEATURE: Record<string, Feature> = {
  orders: "translations",
  clients: "clients",
  finance: "finances",
  translators: "translators",
  notaries: "notaries",
  reports: "reports",
  users: "users",
};

export function featureOfPermission(permission: string): Feature | undefined {
  return PERMISSION_FEATURE[permission.split(".")[0]];
}

/** The modules shown with a lock when the person has none: a taste of each step up, not the whole list. */
const TEASERS: readonly string[] = ["translations", "clients", "finances", "translators", "reports"];

/** A module by the person's tier alone: with no Office session, or in a personal workspace without a plan. */
export function tierModuleAccess(module: string, tier: Tier): ModuleAccess {
  if (!isGatedFeature(module)) return "hidden";
  if (can(tier, module)) return "open";
  return TEASERS.includes(module) ? "locked" : "hidden";
}

/**
 * Display prices in GEL per month. Freelancer is final (199: it includes everything in
 * Professional, which is 80 GEL once, plus the office tools); the others are placeholders
 * until final pricing is set.
 */
export const TIER_PRICE_GEL: Record<Tier, number | null> = {
  free: null,
  starter20: 30,
  starter50: 80,
  freelancer: 199,
  bureau: 299,
};
