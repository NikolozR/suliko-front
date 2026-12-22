"use client";
import { Link, usePathname } from "@/i18n/navigation";
import LockedFeatureDialog from "./LockedFeatureDialog";
import { COMPANY_EMAIL } from "@/shared/constants/company";
import { DEFAULT_TIER, type Tier } from "@/shared/entitlements";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useUserStore } from "@/features/auth/store/userStore";
import { useTextTranslationStore } from "@/features/translation/store/textTranslationStore";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import { UserProfile } from "@/features/auth/types/types.User";
import { HistoryDropdown } from "@/features/chatHistory/components/HistoryDropdown";
import { SidebarLanguageSelector } from "./SidebarLanguageSelector";
import {
  Plus,
  BookMarked,
  FolderOpen,
  FileText,
  HelpCircle,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  History,
  Briefcase,
  ClipboardList,
  CreditCard,
  Lock,
} from "lucide-react";
import { useSidebarStore } from "@/shared/store/sidebarStore";
import { SidebarBalanceCard } from "./SidebarBalanceCard";
import { KbdCombo } from "@/shared/components/Kbd";
import { GO_TARGETS } from "@/shared/shortcuts/definitions";
import { useShortcuts } from "@/shared/shortcuts/ShortcutsProvider";
import { useLocale, useTranslations } from "next-intl";
import { OFFICE_URL, officeLocale } from "@/features/sulikoOffice/lib/officeLinks";
import { NAVIGATION } from "@office/shared/config/navigation";
import { HUE_CLASSES } from "@office/shared/lib/hues";
import type { OfficeNavEntry } from "@/shared/nav/officeNav";
import { WORKSPACE_SECTIONS, officeHref as officeModuleHref, workspaceLocale } from "@/shared/nav/workspace";

const NAV_ITEMS = [
  {
    label: "newTranslation",
    href: "/text",
    icon: Plus,
  },
  {
    // What bureaus have assigned to this person. Always there for someone
    // signed in: the page itself says so when no bureau has added them yet.
    label: "orders",
    href: "/assignments",
    icon: ClipboardList,
    requiresAuth: true,
  },
  // Help, Feedback and the language are on the Profile page for someone
  // signed in (`ProfileLanguageAndHelp`). A visitor has no profile, so they
  // stay here.
  {
    label: "help",
    href: "/help",
    icon: HelpCircle,
    disabled: false,
    signedOutOnly: true,
  },
  {
    label: "feedback",
    href: "/feedback",
    icon: MessageSquare,
    disabled: false,
    signedOutOnly: true,
  },
];

/**
 * The Alt+digit hint of a sidebar link: shown on hover and focus, and on every
 * link at once while Alt is held, so the digits can be read off the sidebar.
 * Not when collapsed, where the link's title carries it.
 */
function ShortcutHint({ href }: { href: string }) {
  const { altHeld } = useShortcuts();
  const target = GO_TARGETS.find((entry) => entry.href === href);
  if (!target) return null;
  return (
    <KbdCombo
      keys={["Alt", target.digit]}
      className={`ml-auto hidden shrink-0 transition-opacity md:inline-flex ${
        altHeld ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
      }`}
    />
  );
}

/** "Passport (Alt 3)" for a link that has a digit, else just the name. */
function hintTitle(name: string, href: string): string {
  const target = GO_TARGETS.find((entry) => entry.href === href);
  return target ? `${name} (Alt ${target.digit})` : name;
}

interface SidebarProps {
  initialUserProfile?: UserProfile | null;
  /**
   * The Office half of the one sidebar (shared/nav/workspace.ts): the modules
   * this person may open, and the locked ones above their plan. Null for a
   * visitor.
   */
  office?: OfficeNavEntry[] | null;
  /** Whether those come from an Office session, not from the person's tier alone. */
  hasOfficeSession?: boolean;
  /** The person's plan, for the "Your plan" line of a locked module's explanation. */
  currentTier?: Tier;
}

/** Office's icon and colour for a module, from its own navigation. */
const OFFICE_ITEMS = new Map(NAVIGATION.flatMap((section) => section.items).map((item) => [item.href, item]));

export default function Sidebar({ initialUserProfile, office = null, hasOfficeSession = false, currentTier = DEFAULT_TIER }: SidebarProps) {
  const pathname = usePathname();
  const { token } = useAuthStore();
  const { userProfile, setUserProfile } = useUserStore();
  const { reset: resetTextTranslation } = useTextTranslationStore();
  const { reset: resetDocumentTranslation } = useDocumentTranslationStore();
  const [isProjectsOpen, setIsProjectsOpen] = useState(true);
  // A locked module the person clicked: explained in place, never opened.
  const [lockedItem, setLockedItem] = useState<OfficeNavEntry | null>(null);

  const storeIsCollapsed = useSidebarStore((state) => state.isCollapsed!);
  const mobileOpen = useSidebarStore((state) => state.mobileOpen);
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [isClient, setIsClient] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();

    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const t = useTranslations('Sidebar');
  const locale = useLocale();

  // Until the browser has read its own token, go by what the server saw: the
  // profile it fetched with the token cookie. Otherwise every page load would
  // paint the visitor's links first and then swap them.
  const signedIn = Boolean(token) || (!isClient && Boolean(initialUserProfile));

  // Hydrate userStore with server-fetched data
  useEffect(() => {
    if (initialUserProfile && !userProfile) {
      setUserProfile(initialUserProfile);
    }
  }, [initialUserProfile, userProfile, setUserProfile]);


  // The phone drawer closes on every navigation, and when the screen grows.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, isMobile, setMobileOpen]);

  const isActive = (href: string) => {
    if (href === '/text') {
      return pathname === '/text' || pathname === '/document';
    }
    if (href === '/assignments') {
      return pathname === '/assignments' || pathname.startsWith('/assignments/');
    }
    return pathname === href;
  };

  const visibleNavItems = NAV_ITEMS.filter(item => {
    // With Office's Orders, bureau assignments are its "From bureaus" view.
    if (hasOfficeSession && office?.some((entry) => entry.href === "translations" && !entry.locked) && item.href === '/assignments') {
      return false;
    }
    if (item.signedOutOnly) {
      return !signedIn;
    }
    if (item.requiresAuth) {
      return signedIn;
    }
    return true;
  });

  // Determine effective collapsed state for rendering to prevent hydration mismatch
  // On screens < 680px, always treat as collapsed regardless of stored preference
  // On a phone the drawer is drawn full (never folded) while it is open.
  const effectiveIsCollapsed = !isClient ? false : isMobile ? !mobileOpen : storeIsCollapsed;

  const officeHref = officeModuleHref(locale, "billing");
  // Office's Billing is the Plans link at the foot, which is always there.
  const modules = office?.filter((entry) => entry.href !== "billing") ?? [];


  // const renderOverlay = () => {
  //   if (isMobile) {
  //     return (
  //       <div
  //         className={`fixed inset-0 z-30 md:hidden transition-all duration-300 ${!effectiveIsCollapsed
  //             ? "bg-black/40 backdrop-blur-[2px] opacity-100 pointer-events-auto"
  //             : "bg-transparent opacity-0 pointer-events-none"
  //           }`}
  //         onClick={() => storeSetIsCollapsed(true)}
  //         aria-hidden="true"
  //       />
  //     );
  //   }
  //   return null;
  // };

  // The admin console has its own sections (shared/nav/admin-path.ts).
  if (/^\/admin(\/|$)/.test(pathname ?? "")) return null;

  return (
    <>
      {/* {renderOverlay()} */}
      {/* The same frame as Suliko Office's sidebar: under the 56px top bar,
          4rem collapsed, 14rem at md, 16rem at lg. The mark, the switch that
          folds it and the product switch are in the top bar (shell/Topbar). */}
      {/* Scrim behind the phone drawer. */}
      {isMobile && mobileOpen && (
        <div aria-hidden className="fixed inset-0 top-14 z-30 bg-black/50 md:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <aside
        className={`sidebar-main ${isMobile && mobileOpen ? "flex pb-16 shadow-float-3" : "hidden"} md:flex md:pb-0 flex-col fixed inset-y-0 left-0 z-40 overflow-hidden border-r pt-14 print:hidden ${effectiveIsCollapsed
          ? "w-16"
          : "w-56 lg:w-64"
          }`}
      >
        <nav className="custom_scroll no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-4 space-y-0.5">
          {visibleNavItems.map(({ label, href, icon: Icon, disabled }) => (
            disabled ? (
              <span
                key={href}
                className={`sidebar-item-disabled group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 opacity-50 cursor-not-allowed select-none ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
                aria-disabled="true"
                tabIndex={-1}
              >
                <Icon className="size-4 shrink-0" />
                {!effectiveIsCollapsed && (
                  <span className="whitespace-nowrap">{t(label)}</span>
                )}
              </span>
            ) : (
              <Link
                key={href}
                href={href}
                onClick={label === "newTranslation" ? () => {
                  resetTextTranslation();
                  resetDocumentTranslation();
                } : undefined}
                className={label === "newTranslation"
                  ? `group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-all suliko-default-bg text-primary-foreground dark:text-white font-semibold hover:opacity-90 shadow-sm ${effectiveIsCollapsed ? "justify-center px-0" : ""}`
                  : `sidebar-item group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-colors ${isActive(href)
                    ? "sidebar-item-active font-medium"
                    : ""
                  } ${effectiveIsCollapsed ? "justify-center px-0" : ""}`
                }
                aria-current={isActive(href) ? "page" : undefined}
                title={effectiveIsCollapsed ? hintTitle(t(label), href) : undefined}
              >
                <div className="relative flex items-center">
                  <Icon
                    className="size-4 shrink-0"
                  />
                </div>
                {!effectiveIsCollapsed && (
                  <>
                    <span className="whitespace-nowrap">
                      {t(label)}
                    </span>
                    <ShortcutHint href={href} />
                  </>
                )}
              </Link>
            )
          ))}

          {!signedIn && (
            <div className="w-full">
              <SidebarLanguageSelector isCollapsed={effectiveIsCollapsed} />
            </div>
          )}

          {token && (
            <Link
              href="/projects"
              className={`sidebar-item group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-colors ${pathname === "/projects" || pathname?.startsWith("/projects/")
                ? "sidebar-item-active font-medium"
                : ""
                } ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
              aria-current={pathname === "/projects" || pathname?.startsWith("/projects/") ? "page" : undefined}
              title={effectiveIsCollapsed ? hintTitle(t("projects"), "/projects") : undefined}
            >
              <FolderOpen className="size-4 shrink-0" />
              {!effectiveIsCollapsed && (
                <>
                  <span className="whitespace-nowrap truncate">{t("projects")}</span>
                  <ShortcutHint href="/projects" />
                </>
              )}
            </Link>
          )}

          {token && (
            <Link
              href="/templates"
              className={`sidebar-item group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-colors ${pathname === "/templates" || pathname?.startsWith("/templates/")
                ? "sidebar-item-active font-medium"
                : ""
                } ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
              aria-current={pathname === "/templates" || pathname?.startsWith("/templates/") ? "page" : undefined}
              title={effectiveIsCollapsed ? hintTitle(t("myTemplates"), "/templates") : undefined}
            >
              <FileText className="size-4 shrink-0" />
              {!effectiveIsCollapsed && (
                <>
                  <span className="whitespace-nowrap truncate">{t("myTemplates")}</span>
                  <ShortcutHint href="/templates" />
                </>
              )}
            </Link>
          )}

          {token && (
            <Link
              href="/library"
              className={`sidebar-item group text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-colors ${pathname === "/library"
                ? "sidebar-item-active font-medium"
                : ""
                } ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
              aria-current={pathname === "/library" ? "page" : undefined}
              title={effectiveIsCollapsed ? t("myLibrary") : undefined}
            >
              <BookMarked className="size-4 shrink-0" />
              {!effectiveIsCollapsed && <span className="whitespace-nowrap truncate">{t("myLibrary")}</span>}
            </Link>
          )}

          {token && (
            <div className="relative space-y-1">
              <div className="flex items-center">
                <Link
                  href="/history"
                  className={`sidebar-item group flex-1 min-w-0 text-sm font-medium flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 transition-colors ${pathname === "/history" || pathname?.startsWith("/translations/")
                    ? "sidebar-item-active font-medium"
                    : ""
                    } ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
                  aria-current={pathname === "/history" || pathname?.startsWith("/translations/") ? "page" : undefined}
                  title={effectiveIsCollapsed ? hintTitle(t("history"), "/history") : undefined}
                >
                  <History className="size-4 shrink-0" />
                  {!effectiveIsCollapsed && (
                    <>
                      <span className="whitespace-nowrap truncate">{t("history")}</span>
                      <ShortcutHint href="/history" />
                    </>
                  )}
                </Link>
                {!effectiveIsCollapsed && (
                  <button
                    onClick={() => setIsProjectsOpen(!isProjectsOpen)}
                    className="sidebar-item p-2 rounded-md transition-colors shrink-0"
                    aria-label={isProjectsOpen ? "Collapse history list" : "Expand history list"}
                  >
                    {isProjectsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                )}
              </div>
              <HistoryDropdown isCollapsed={effectiveIsCollapsed} isOpen={isProjectsOpen} />
            </div>
          )}

          {/* The Office half: the same items, order, icons and colours as
              Office's own sidebar. Another root layout, so plain links. */}
          {modules.length > 0 && (
            <div className="pt-6">
              <div className="mx-2 mb-2 border-t border-sidebar-border" />
              <ul className="space-y-0.5">
                {modules.map(({ href, label, locked, requires }) => {
                  const item = OFFICE_ITEMS.get(href);
                  const Icon = item?.icon ?? Briefcase;
                  return (
                    <li key={href}>
                      {locked ? (
                        <button
                          type="button"
                          onClick={() => setLockedItem({ href, label, locked, requires })}
                          aria-haspopup="dialog"
                          aria-label={`${label}: ${t("locked")}`}
                          title={effectiveIsCollapsed ? label : undefined}
                          className={`sidebar-item group flex w-full items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 text-left text-sm font-medium transition-colors ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
                        >
                          <Icon className={`size-4 shrink-0 ${item ? HUE_CLASSES[item.hue].ink : ""}`} aria-hidden />
                          {!effectiveIsCollapsed && <span className="truncate">{label}</span>}
                          {effectiveIsCollapsed && <span className="sr-only">{label}</span>}
                          {!effectiveIsCollapsed && (
                            <Lock className="ml-auto size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          )}
                        </button>
                      ) : (
                      <a
                        href={officeModuleHref(locale, href)}
                        title={effectiveIsCollapsed ? label : undefined}
                        className={`sidebar-item group flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 text-sm font-medium transition-colors ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
                      >
                        <Icon className={`size-4 shrink-0 ${item ? HUE_CLASSES[item.hue].ink : ""}`} aria-hidden />
                        {!effectiveIsCollapsed && <span className="truncate">{label}</span>}
                        {effectiveIsCollapsed && <span className="sr-only">{label}</span>}
                      </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

        </nav>

        {/* The foot, as in Office: this product's meter (the page balance, where
            Office shows the month's orders) and the way to the other product.
            Profile, the shortcuts and Sign out are in the top bar's user menu. */}
        {token && (
          <div className="shrink-0 space-y-1 border-t border-sidebar-border px-2 py-3">
            {userProfile && <SidebarBalanceCard profile={userProfile} collapsed={effectiveIsCollapsed} />}
            <a
              href={officeHref}
              title={effectiveIsCollapsed ? t("plans") : undefined}
              aria-label={effectiveIsCollapsed ? t("plans") : undefined}
              className={`sidebar-item group flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 text-sm font-medium transition-colors ${effectiveIsCollapsed ? "justify-center px-0" : ""}`}
            >
              <CreditCard className="size-4 shrink-0" aria-hidden />
              {!effectiveIsCollapsed && <span className="truncate">{t("plans")}</span>}
            </a>
          </div>
        )}
      </aside>
      <LockedFeatureDialog
        item={
          lockedItem
            ? {
                ...lockedItem,
                Icon: OFFICE_ITEMS.get(lockedItem.href)?.icon ?? Briefcase,
                inkClass: OFFICE_ITEMS.get(lockedItem.href) ? HUE_CLASSES[OFFICE_ITEMS.get(lockedItem.href)!.hue].ink : "",
              }
            : null
        }
        current={currentTier}
        salesEmail={COMPANY_EMAIL}
        onClose={() => setLockedItem(null)}
      />

    </>
  );
} 