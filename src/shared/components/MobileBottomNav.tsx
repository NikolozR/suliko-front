"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Plus, History, HelpCircle, User, ClipboardList, Briefcase, Lock } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useLocale, useTranslations } from "next-intl";
import { OFFICE_URL, officeLocale } from "@/features/sulikoOffice/lib/officeLinks";
import { useTextTranslationStore } from "@/features/translation/store/textTranslationStore";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import type { OfficeContext, OfficeNavEntry } from "@/shared/nav/officeNav";
import { NAVIGATION } from "@office/shared/config/navigation";
import { HUE_CLASSES } from "@office/shared/lib/hues";
import { officeHref as officeModuleHref } from "@/shared/nav/workspace";
import { COMPANY_EMAIL } from "@/shared/constants/company";
import { DEFAULT_TIER, type Tier } from "@/shared/entitlements";
import LockedFeatureDialog from "./LockedFeatureDialog";
import { isAdminPath } from "@/shared/nav/admin-path";
import { WorkspaceLink } from "@/shared/nav/WorkspaceLink";
import { OfficeBottomBar } from "./shell/OfficeBottomBar";

/** Office's icon and colour for a module, from its own navigation. */
const OFFICE_ITEMS = new Map(NAVIGATION.flatMap((section) => section.items).map((item) => [item.href, item]));

interface MobileBottomNavProps {
  office?: OfficeContext | null;
  /** Office's modules for the Workspace menu (locked ones for a Free account). */
  modules?: OfficeNavEntry[] | null;
  currentTier?: Tier;
}

export default function MobileBottomNav({ office = null, modules = null, currentTier = DEFAULT_TIER }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { token } = useAuthStore();
  const t = useTranslations("Sidebar");
  const locale = useLocale();
  const resetTextTranslation = useTextTranslationStore((s) => s.reset);
  const resetDocumentTranslation = useDocumentTranslationStore((s) => s.reset);

  const barRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lockedItem, setLockedItem] = useState<OfficeNavEntry | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  // The tapped tab, so the highlight starts moving before the page has loaded.
  const [pending, setPending] = useState<string | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    setPending(null);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const isActive = (href: string) => {
    const segments = pathname.split("/").slice(2).join("/");
    return `/${segments}`.startsWith(href);
  };

  const newTranslation = {
    label: t("newTranslation"),
    href: "/text" as const,
    icon: Plus,
    primary: true,
    onClick: () => {
      resetTextTranslation();
      resetDocumentTranslation();
    },
  };

  // New translation sits in the middle and stands out. Signed in: Help is on the
  // Profile page, with Feedback and the language, which leaves room for the
  // orders bureaus have assigned. Projects stay in the desktop sidebar only.
  const navItems = token
    ? [
        { label: t("history"), href: "/history" as const, icon: History },
        { label: t("orders"), href: "/assignments" as const, icon: ClipboardList },
        newTranslation,
        { label: t("profile"), href: "/profile" as const, icon: User },
      ]
    : [
        { label: t("help"), href: "/help" as const, icon: HelpCircle },
        newTranslation,
        { label: t("login"), href: "/sign-in" as const, icon: User },
      ];

  const itemBase =
    "relative z-10 flex h-12 flex-1 items-center justify-center rounded-full transition-colors motion-reduce:transition-none";
  const itemTone = (active: boolean) => (active ? "text-accent-text" : "text-muted-foreground");

  const hasMenu = Boolean(token && modules && modules.length > 0);

  const officeLink = !token ? null : hasMenu ? (
    <div ref={menuRef} className="relative flex flex-1">
      <button
        type="button"
        aria-label={t("office")}
        title={t("office")}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        className={`${itemBase} ${itemTone(menuOpen)}`}
      >
        <Briefcase className="h-6 w-6" aria-hidden />
      </button>
      <div
        role="menu"
        aria-hidden={!menuOpen}
        className={`absolute bottom-full right-0 mb-4 w-60 origin-bottom-right overflow-hidden rounded-2xl border bg-card py-1 shadow-float-3 will-change-[opacity,transform] transition-[opacity,translate,scale,visibility] duration-[220ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${
          menuOpen
            ? "visible translate-y-0 scale-100 opacity-100"
            : "invisible translate-y-3 scale-90 opacity-0 delay-0 [transition-delay:0s,0s,0s,220ms]"
        }`}
      >
        {modules!.map((entry) => {
          const item = OFFICE_ITEMS.get(entry.href);
          const Icon = item?.icon ?? Briefcase;
          const ink = item ? HUE_CLASSES[item.hue].ink : "";
          const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-foreground hover:bg-muted";
          return entry.locked ? (
            <button
              key={entry.href}
              type="button"
              role="menuitem"
              tabIndex={menuOpen ? 0 : -1}
              aria-label={`${entry.label}: ${t("locked")}`}
              onClick={() => {
                setMenuOpen(false);
                setLockedItem(entry);
              }}
              className={row}
            >
              <Icon className={`h-5 w-5 shrink-0 ${ink}`} aria-hidden />
              <span className="truncate">{entry.label}</span>
              <Lock className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ) : (
            <a
              key={entry.href}
              role="menuitem"
              tabIndex={menuOpen ? 0 : -1}
              href={officeModuleHref(locale, entry.href)}
              className={row}
            >
              <Icon className={`h-5 w-5 shrink-0 ${ink}`} aria-hidden />
              <span className="truncate">{entry.label}</span>
            </a>
          );
        })}
        <a
          role="menuitem"
          tabIndex={menuOpen ? 0 : -1}
          href={officeModuleHref(locale, "billing")}
          className="mt-1 flex w-full items-center gap-3 border-t px-4 py-3 text-sm font-medium text-accent-text hover:bg-muted"
        >
          {t("plans")}
        </a>
      </div>
    </div>
  ) : (
    <a
      href={`${OFFICE_URL}/${officeLocale(locale)}/dashboard`}
      aria-label={t("office")}
      title={t("office")}
      className={`${itemBase} ${itemTone(false)}`}
    >
      <Briefcase className="h-6 w-6" aria-hidden />
    </a>
  );

  const activeHref =
    pending ?? navItems.find((i) => !("primary" in i) && isActive(i.href))?.href ?? null;

  useLayoutEffect(() => {
    const measure = () => {
      const el = activeHref ? itemRefs.current[activeHref] : null;
      setPill(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeHref, token]);

  // The admin console has its own sections and no phone bar.
  if (isAdminPath(pathname)) return null;

  // Signed in to Office: the one phone bar, the same as on Office's screens.
  // (Without a plan there is nothing of Office's to put on it.)
  if (office && !office.modulesLocked) return <OfficeBottomBar office={office} />;

  return (
    <>
    <nav
      aria-label={t("newTranslation")}
      className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 px-3 md:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
    >
      <div ref={barRef} className="pointer-events-auto relative flex h-16 items-center justify-around gap-1 rounded-full border bg-card px-2 shadow-float-3">
        <span
          aria-hidden
          className="pointer-events-none absolute top-2 h-12 rounded-full bg-accent-text/15 transition-[left,width,opacity] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: pill?.left ?? 0, width: pill?.width ?? 0, opacity: pill ? 1 : 0 }}
        />
        {navItems.map(({ label, href, icon: Icon, ...rest }) => {
          const active = href === activeHref;
          const onClick = "onClick" in rest ? rest.onClick : undefined;
          if ("primary" in rest && rest.primary) {
            return (
              <WorkspaceLink
                key={href}
                half="translate"
                href={href}
                onClick={onClick}
                aria-label={label}
                title={label}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-suliko-default-color text-white shadow-float-2 transition-transform active:scale-95 motion-reduce:transition-none"
              >
                <Icon className="h-7 w-7" aria-hidden />
              </WorkspaceLink>
            );
          }
          return (
            <WorkspaceLink
              key={href}
              half="translate"
              href={href}
              ref={(el) => {
                itemRefs.current[href] = el;
              }}
              onClick={() => {
                setPending(href);
                onClick?.();
              }}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              title={label}
              className={`${itemBase} ${itemTone(active)}`}
            >
              <Icon className="h-6 w-6" aria-hidden />
            </WorkspaceLink>
          );
        })}
        {officeLink}
      </div>
    </nav>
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
