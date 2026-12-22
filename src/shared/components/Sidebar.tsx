"use client";

import { useEffect, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import {
  BookMarked,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  FileText,
  FolderOpen,
  HelpCircle,
  History,
  Lock,
  MessageSquare,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";

import { useAuthStore } from "@/features/auth/store/authStore";
import { useUserStore } from "@/features/auth/store/userStore";
import type { UserProfile } from "@/features/auth/types/types.User";
import { HistoryDropdown } from "@/features/chatHistory/components/HistoryDropdown";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import { useTextTranslationStore } from "@/features/translation/store/textTranslationStore";
import { KbdCombo } from "@/shared/components/Kbd";
import { COMPANY_EMAIL } from "@/shared/constants/company";
import { DEFAULT_TIER, type Tier } from "@/shared/entitlements";
import { cn } from "@/shared/lib/utils";
import { activeEntry } from "@/shared/nav/active";
import { isAdminPath } from "@/shared/nav/admin-path";
import type { OfficeNavEntry } from "@/shared/nav/officeNav";
import { WorkspaceLink } from "@/shared/nav/WorkspaceLink";
import { GO_TARGETS } from "@/shared/shortcuts/definitions";
import { useShortcuts } from "@/shared/shortcuts/ShortcutsProvider";
import { useSidebarStore } from "@/shared/store/sidebarStore";
import type { ShellUsage } from "@office/shared/components/shell/usage-banner";
import { NAVIGATION } from "@office/shared/config/navigation";
import { HUE_CLASSES } from "@office/shared/lib/hues";

import LockedFeatureDialog from "./LockedFeatureDialog";
import { SidebarBalanceCard } from "./SidebarBalanceCard";
import { SidebarLanguageSelector } from "./SidebarLanguageSelector";
import { SidebarOrdersMeter } from "./SidebarOrdersMeter";

/** Office's icon and colour for a module, from its own navigation. */
const OFFICE_ITEMS = new Map(NAVIGATION.flatMap((section) => section.items).map((item) => [item.href, item]));

const ROW =
  "group flex items-center gap-3 rounded-md px-3 py-2 pointer-coarse:py-3.5 text-sm font-medium transition-colors";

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

interface ItemProps extends Omit<ComponentPropsWithoutRef<typeof WorkspaceLink>, "children"> {
  label: string;
  icon: LucideIcon;
  /** Colour of the icon; Translate's entries keep the text colour. */
  ink?: string;
  collapsed: boolean;
  active?: boolean;
  /** The one solid button, New translation. */
  primary?: boolean;
  children?: ReactNode;
}

function Item({ label, icon: Icon, ink, collapsed, active = false, primary = false, className, children, ...link }: ItemProps) {
  return (
    <WorkspaceLink
      {...link}
      aria-current={active ? "page" : undefined}
      title={collapsed ? hintTitle(label, link.href) : undefined}
      className={cn(
        ROW,
        primary
          ? "bg-suliko-default-color font-semibold text-white shadow-sm hover:opacity-90"
          : cn("sidebar-item", active && "sidebar-item-active"),
        collapsed && "justify-center px-0",
        className,
      )}
    >
      <Icon className={cn("size-4 shrink-0", ink)} aria-hidden />
      <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
      {!collapsed && children}
    </WorkspaceLink>
  );
}

interface SidebarProps {
  initialUserProfile?: UserProfile | null;
  /** Office's modules for this person, locked ones included, or null when there are none to show. */
  modules?: OfficeNavEntry[] | null;
  /**
   * Whether there is an Office session, which open modules alone do not tell
   * (the person's tier opens them too). They are then signed in, whatever
   * Translate's token says.
   */
  hasOffice?: boolean;
  /** This month's orders against the Office package, for those who can open Billing. */
  usage?: ShellUsage | null;
  /** The person's plan, for the "Your plan" line of a locked module's explanation. */
  currentTier?: Tier;
}

/**
 * The one sidebar, on Translate's screens and on Office's: New translation,
 * From bureaus, Projects, Templates, Library, History, Office's modules, Plans
 * and the page balance. The mark and the switch that folds it are in the top
 * bar (shell/Topbar).
 *
 * It is drawn from the address, the stores and its props only, never from
 * which half is showing, so it stays the same from one screen to the next.
 */
export default function Sidebar({
  initialUserProfile,
  modules = null,
  hasOffice = false,
  usage = null,
  currentTier = DEFAULT_TIER,
}: SidebarProps) {
  const t = useTranslations("Sidebar");
  const pathname = usePathname();
  const token = useAuthStore((state) => state.token);
  const { userProfile, setUserProfile } = useUserStore();
  const resetTextTranslation = useTextTranslationStore((state) => state.reset);
  const resetDocumentTranslation = useDocumentTranslationStore((state) => state.reset);
  const isCollapsed = useSidebarStore((state) => state.isCollapsed);
  const mobileOpen = useSidebarStore((state) => state.mobileOpen);
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [historyOpen, setHistoryOpen] = useState(true);
  // A locked module the person clicked: explained in place, never opened.
  const [lockedItem, setLockedItem] = useState<OfficeNavEntry | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // The phone drawer closes on every navigation, and when the screen grows.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, isMobile, setMobileOpen]);

  // And on Escape, as any overlay does.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, setMobileOpen]);

  useEffect(() => {
    if (initialUserProfile && !userProfile) setUserProfile(initialUserProfile);
  }, [initialUserProfile, userProfile, setUserProfile]);

  // The admin console has its own sections (shared/nav/admin-path.ts).
  if (isAdminPath(pathname)) return null;

  // Until the browser has read its own token, go by what the server saw.
  // Otherwise every page load would paint the visitor's links first and then
  // swap them.
  const signedIn = hasOffice || Boolean(token) || (!isClient && Boolean(initialUserProfile));
  // Before the browser takes over, the full panel is drawn, clipped to the
  // width the inline script has set. On a phone the drawer is never folded.
  const collapsed = isClient && !isMobile && isCollapsed;
  const drawerOpen = isMobile && mobileOpen;

  const active = activeEntry(pathname);
  const isActive = (half: "translate" | "office", href: string) => active?.half === half && active.href === href;
  // With Office's Orders, bureau assignments are its "From bureaus" view. A
  // personal workspace without a plan has an Office session but no Orders.
  const hasOrders = hasOffice && modules?.some((entry) => entry.href === "translations" && !entry.locked);
  const showAssignments = signedIn && !hasOrders;
  const profile = userProfile ?? (isClient ? null : initialUserProfile) ?? null;

  const translateItem = (href: string, label: string, icon: LucideIcon) => (
    <Item half="translate" href={href} label={label} icon={icon} collapsed={collapsed} active={isActive("translate", href)}>
      <ShortcutHint href={href} />
    </Item>
  );

  return (
    <>
      {drawerOpen && (
        <div aria-hidden className="fixed inset-0 top-14 z-30 bg-black/50 md:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <aside
        className={cn(
          "sidebar-main fixed inset-y-0 left-0 z-40 w-56 flex-col overflow-hidden border-r pt-14 print:hidden",
          "md:flex md:w-[var(--sidebar-width-md)] md:pb-0 lg:w-[var(--sidebar-width-lg)]",
          drawerOpen ? "flex pb-16 shadow-float-3" : "hidden",
        )}
      >
        <nav className="custom_scroll no-scrollbar min-h-0 flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto px-2 py-4 whitespace-nowrap">
          <Item
            half="translate"
            href="/text"
            label={t("newTranslation")}
            icon={Plus}
            primary
            collapsed={collapsed}
            active={isActive("translate", "/text")}
            onClick={() => {
              resetTextTranslation();
              resetDocumentTranslation();
            }}
          >
            <ShortcutHint href="/text" />
          </Item>

          {showAssignments && translateItem("/assignments", t("orders"), ClipboardList)}

          {signedIn ? (
            <>
              {translateItem("/projects", t("projects"), FolderOpen)}
              {translateItem("/templates", t("myTemplates"), FileText)}
              {translateItem("/library", t("myLibrary"), BookMarked)}
              <div className="space-y-1">
                <div className="flex items-center">
                  <div className="min-w-0 flex-1">{translateItem("/history", t("history"), History)}</div>
                  {!collapsed && token && (
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(!historyOpen)}
                      className="sidebar-item shrink-0 rounded-md p-2 transition-colors"
                      aria-expanded={historyOpen}
                      aria-label={t("recentHistory")}
                    >
                      {historyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                {token && <HistoryDropdown isCollapsed={collapsed} isOpen={historyOpen} />}
              </div>
            </>
          ) : (
            // Help, Feedback and the language are on the Profile page for someone
            // signed in. A visitor has no profile, so they stay here.
            <>
              {translateItem("/help", t("help"), HelpCircle)}
              {translateItem("/feedback", t("feedback"), MessageSquare)}
              <SidebarLanguageSelector isCollapsed={collapsed} />
            </>
          )}

          {modules && modules.length > 0 && (
            <ul className="border-sidebar-border mt-4 space-y-0.5 border-t pt-4">
              {modules.map((entry) => {
                const item = OFFICE_ITEMS.get(entry.href);
                const Icon = item?.icon ?? Briefcase;
                const ink = item && HUE_CLASSES[item.hue].ink;
                return (
                  <li key={entry.href}>
                    {entry.locked ? (
                      <button
                        type="button"
                        onClick={() => setLockedItem(entry)}
                        aria-haspopup="dialog"
                        aria-label={`${entry.label}: ${t("locked")}`}
                        title={collapsed ? entry.label : undefined}
                        className={cn(ROW, "sidebar-item w-full text-left", collapsed && "justify-center px-0")}
                      >
                        <Icon className={cn("size-4 shrink-0", ink)} aria-hidden />
                        {!collapsed && <span className="truncate">{entry.label}</span>}
                        {!collapsed && <Lock className="text-muted-foreground ml-auto size-3.5 shrink-0" aria-hidden />}
                      </button>
                    ) : (
                      <Item
                        half="office"
                        href={entry.href}
                        label={entry.label}
                        icon={Icon}
                        ink={ink}
                        collapsed={collapsed}
                        active={isActive("office", entry.href)}
                        // What Office's first-run tips point at (onboarding-tips/tips.ts).
                        data-tip={`nav-${entry.href}`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        {signedIn && (
          <div className="border-sidebar-border shrink-0 space-y-1 border-t px-2 py-3 whitespace-nowrap">
            <Item
              half="office"
              href="billing"
              label={t("plans")}
              icon={CreditCard}
              collapsed={collapsed}
              active={isActive("office", "billing")}
            />
            {profile && <SidebarBalanceCard profile={profile} collapsed={collapsed} />}
            {usage && <SidebarOrdersMeter usage={usage} collapsed={collapsed} />}
          </div>
        )}
      </aside>
      <LockedFeatureDialog
        item={
          lockedItem
            ? {
                ...lockedItem,
                Icon: OFFICE_ITEMS.get(lockedItem.href)?.icon ?? Briefcase,
                inkClass: OFFICE_ITEMS.has(lockedItem.href) ? HUE_CLASSES[OFFICE_ITEMS.get(lockedItem.href)!.hue].ink : "",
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
