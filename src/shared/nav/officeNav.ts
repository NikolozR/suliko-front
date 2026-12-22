import "server-only";

import type { AbstractIntlMessages } from "next-intl";

import { getBillingUsage } from "@office/features/billing/api";
import { getUnreadCount } from "@office/features/notifications/api";
import type { OrgChoice } from "@office/shared/auth/actions";
import type { Permission } from "@office/shared/auth/permissions";
import { planAllows, type Plan } from "@office/shared/auth/plans";
import {
  accountTier,
  isGatedFeature,
  minTierFor,
  tierModuleAccess,
  workspaceModuleAccess,
  type ModuleAccess,
  type Tier,
} from "@/shared/entitlements";
import { getSession } from "@office/shared/auth/session";
import type { ShellUsage } from "@office/shared/components/shell/usage-banner";
import { NAVIGATION } from "@office/shared/config/navigation";

import { translateSearchTexts } from "@/features/search/texts";
import type { TranslateSearchTexts } from "@/features/search/types";
import { translateMessages } from "@/shared/i18n/translateMessages";

import { officeLocaleOf } from "./workspace";

/** One Office item of the sidebar: module and its label. Serialisable. */
export interface OfficeNavEntry {
  href: string;
  label: string;
  /**
   * The person's tier does not include this module. The sidebar still shows
   * it, with a lock, and a click explains the upgrade in place.
   */
  locked?: boolean;
  /** For a locked entry: the lowest tier that includes it. */
  requires?: Tier;
}

/**
 * What the one shell needs to draw Office's half, on every screen: the
 * sidebar's Office section, and the top bar's organisation switcher, search
 * and notifications. All serialisable, handed from the server layout to the
 * client shell.
 */
export interface OfficeContext {
  nav: OfficeNavEntry[];
  locale: "ka" | "en" | "hy";
  /** Office's messages the top bar's pieces use (they are Office components). */
  messages: AbstractIntlMessages;
  timeZone: string;
  permissions: readonly Permission[];
  plan: Plan;
  /** A personal workspace without a plan: signed in to Office, with none of its modules. */
  modulesLocked: boolean;
  organizations: OrgChoice[];
  personal: OrgChoice | null;
  tenantSlug: string;
  tenantName: string;
  /** Who is signed in, for the user menu when Translate's own profile is not at hand. */
  userName: string;
  userLogin: string;
  unread: number;
  /** This month's orders against the package, for those who can open Billing and have the modules. */
  usage: ShellUsage | null;
  /** Translate's "Notifications" texts, for the one bell (a Translate component on this bar). */
  notificationsMessages: AbstractIntlMessages;
  /** The language of those texts: Translate's own, which may be one Office has none of. */
  notificationsLocale: string;
  /** Translate's half of the search box, as words. */
  searchTexts: TranslateSearchTexts;
}

/** A module's sidebar entry, or none when it is hidden. */
function navEntry(href: string, label: string, access: ModuleAccess): OfficeNavEntry[] {
  if (access === "hidden") return [];
  if (access === "open") return [{ href, label }];
  return [{ href, label, locked: true, requires: isGatedFeature(href) ? minTierFor(href) : undefined }];
}

/** The namespaces Office ships to every page (its i18n/client-messages.tsx). */
const SHARED = [
  "account", "auth", "common", "confirm", "enums", "errors", "flash", "forms",
  "nav", "options", "shell", "states", "statuses", "tips", "unsaved",
];

/**
 * Read from the Office session (the `suliko_session` cookie, on this domain
 * since Office is served under /app). Null when there is no Office session or
 * the Office API cannot be reached: the shell then shows only Translate's
 * pieces and a single "Suliko Office" link, which signs in.
 *
 * `sulikoTier` is the tier on the person's suliko.ge account, as the API spells it.
 */
export async function officeContext(locale: string, sulikoTier?: string | null): Promise<OfficeContext | null> {
  if (!process.env.OFFICE_API_BASE_URL) return null;
  try {
    const session = await getSession();
    if (!session || !session.mfaSatisfied) return null;
    const officeLocale = officeLocaleOf(locale);
    const all = (await import(`../../office/messages/${officeLocale}.json`)).default as Record<string, unknown>;
    const messages = Object.fromEntries(SHARED.filter((k) => k in all).map((k) => [k, all[k]])) as AbstractIntlMessages;
    const nav = (all.nav ?? {}) as Record<string, string>;

    const tier = accountTier({ sulikoTier, officePlan: session.plan });
    // Billing is the sidebar's own Plans entry, below the modules, for everyone.
    const modules = NAVIGATION.flatMap((section) => section.items).filter((item) => item.href !== "billing");
    const items = modules.flatMap((item) => {
      const permitted = !item.permission || session.permissions.includes(item.permission);
      const planOk = !item.feature || planAllows(session.plan, item.feature);
      const access =
        session.modulesLocked && isGatedFeature(item.href)
          ? tierModuleAccess(item.href, session.tier)
          : workspaceModuleAccess(item.href, { granted: permitted && planOk, officePlan: session.plan, tier });
      return navEntry(item.href, nav[item.labelKey] ?? item.href, access);
    });

    // Neither figure may be the reason a page fails, so each falls back to none.
    const [unread, usage] = await Promise.all([
      planAllows(session.plan, "notifications") ? getUnreadCount().catch(() => 0) : 0,
      session.permissions.includes("tenant.billing") && !session.modulesLocked
        ? getBillingUsage().then(
            ({ orders, included, level, blocked }): ShellUsage => ({ orders, included, level, blocked }),
            () => null,
          )
        : null,
    ]);

    return {
      nav: items,
      locale: officeLocale,
      messages,
      timeZone: session.timezone,
      permissions: session.permissions,
      plan: session.plan,
      modulesLocked: session.modulesLocked,
      organizations: session.organizations,
      personal: session.personal,
      tenantSlug: session.tenantSlug ?? "",
      tenantName: session.tenantName ?? session.tenantSlug ?? "",
      userName: session.fullName,
      userLogin: session.login,
      unread,
      usage,
      notificationsMessages: await translateMessages(locale, ["Notifications"]),
      notificationsLocale: locale,
      searchTexts: await translateSearchTexts(locale),
    };
  } catch (error) {
    console.error("[office-context] could not read the Office session", error);
    return null;
  }
}

/**
 * For a signed-in person with no Office session (none started yet, or Office
 * cannot be reached): the modules by their tier alone. What the tier includes
 * is a plain link, which signs in to Office when opened; a few of those above
 * it are locked, so the sidebar still shows what the next plans add.
 */
export async function tierNav(locale: string, tier: Tier): Promise<OfficeNavEntry[]> {
  try {
    const all = (await import(`../../office/messages/${officeLocaleOf(locale)}.json`)).default as Record<string, unknown>;
    const nav = (all.nav ?? {}) as Record<string, string>;
    const [main] = NAVIGATION;
    return main.items.flatMap((item) =>
      navEntry(item.href, nav[item.labelKey] ?? item.href, tierModuleAccess(item.href, tier)),
    );
  } catch {
    return [];
  }
}
