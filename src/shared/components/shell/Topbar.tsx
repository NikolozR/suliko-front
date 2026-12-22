"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Keyboard, LogOut, MessageCircle, Monitor, Moon, PanelLeft, Sun, User } from "lucide-react";

import { usePathname as useLocalePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { usePathname } from "next/navigation";
import { useWorkspaceHalf, WorkspaceLink } from "@/shared/nav/WorkspaceLink";
import { forgetRecentOrders } from "@office/shared/lib/recent-orders";
import { isAdminPath } from "@/shared/nav/admin-path";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useUser } from "@/features/auth/hooks/useUser";
import { signOutEverywhere } from "@/features/auth/services/signOut";
import { useTextTranslationStore } from "@/features/translation/store/textTranslationStore";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import { useSidebarStore } from "@/shared/store/sidebarStore";
import { useShortcuts } from "@/shared/shortcuts/ShortcutsProvider";
import SulikoLogoWhite from "../../../../public/Suliko_logo_white.svg";
import type { OfficeContext } from "@/shared/nav/officeNav";
import { OfficeActionsSlot, OfficeSwitcherSlot, OfficeTipsMenuItems } from "./OfficeTopbarParts";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { SearchButton } from "@/features/search/components/SearchButton";

/** A control on the blue bar: white, with a faint white wash on hover. */
const BAR_BUTTON =
  "shrink-0 cursor-pointer items-center justify-center rounded-md text-white transition-colors hover:bg-white/15";

interface TopbarProps {
  /** What the server saw, so the first paint already shows the right side. */
  initiallySignedIn: boolean;
  /**
   * Office's half of the shell, for someone signed in to Office: the bar then
   * carries the organisation switcher, and Office's search and notifications.
   */
  office?: OfficeContext | null;
}

/**
 * The one top bar, on Translate's screens and on Office's. Fixed, full width,
 * 56px, above the sidebar, in the flat brand blue.
 *
 * Left: the sidebar switch, the mark (New translation, on every screen) and
 * the organisation switcher. Right: search, the bell and the user menu, or
 * Sign in for a visitor.
 */
export default function Topbar({ initiallySignedIn, office = null }: TopbarProps) {
  const t = useTranslations("Sidebar");
  const { token } = useAuthStore();
  const [isClient, setIsClient] = useState(false);
  const isCollapsed = useSidebarStore((state) => state.isCollapsed);
  const setIsCollapsed = useSidebarStore((state) => state.setIsCollapsed);
  const mobileOpen = useSidebarStore((state) => state.mobileOpen);
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);

  useEffect(() => setIsClient(true), []);

  // As the sidebar does: until the browser has read its own token, go by what
  // the server saw, or every load would paint Sign in first and then swap it.
  const signedIn = Boolean(office) || Boolean(token) || (!isClient && initiallySignedIn);
  // No workspace sidebar to fold on the admin console's pages.
  const admin = isAdminPath(usePathname());

  return (
    <header className="bg-suliko-default-color fixed inset-x-0 top-0 z-50 flex h-14 items-center gap-2 px-3 text-white print:hidden">
      {/* Folds the sidebar on a desktop; opens it as a drawer on a phone, as
          on Office's bar. A visitor's phone has no sidebar to open. */}
      <button
        type="button"
        onClick={() => {
          if (window.matchMedia("(max-width: 767px)").matches) setMobileOpen(!mobileOpen);
          else setIsCollapsed(!isCollapsed);
        }}
        aria-label={t("toggleSidebar")}
        aria-pressed={!(isClient && isCollapsed)}
        className={`${BAR_BUTTON} ${admin ? "hidden" : signedIn ? "inline-flex" : "hidden md:inline-flex"} size-9 pointer-coarse:size-11`}
      >
        <PanelLeft className="size-[1.1rem]" aria-hidden />
      </button>

      <WorkspaceLink
        half="translate"
        href="/text"
        aria-label={t("home")}
        // As on Office's bar: with the organisation switcher beside it, the mark
        // gives way on a phone so the organisation's name has the room.
        className={`${office ? "hidden sm:flex" : "flex"} shrink-0 items-center rounded-md px-1.5 py-1 hover:bg-white/15`}
      >
        <Image src={SulikoLogoWhite} alt="Suliko" width={80} height={20} priority />
      </WorkspaceLink>

      {signedIn && office && <OfficeSwitcherSlot office={office} />}

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {signedIn && office && <OfficeActionsSlot office={office} />}
        {/* Office's own box serves those signed in to Office. */}
        {signedIn && !office && <SearchButton />}
        {/* Office's own bell serves those signed in to Office; this one is the Translate feed. */}
        {signedIn && !office && <NotificationBell />}
        {signedIn ? (
          <UserMenu office={office} />
        ) : (
          <>
            <ThemeButton />
            <WorkspaceLink
              half="translate"
              href="/sign-in"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-white/10 px-3 text-sm font-medium transition-colors hover:bg-white/20 pointer-coarse:h-11"
            >
              <User className="size-4" aria-hidden />
              {t("login")}
            </WorkspaceLink>
          </>
        )}
      </div>
    </header>
  );
}

/** Light or dark, for a visitor, who has no menu to keep it in. */
function ThemeButton() {
  const t = useTranslations("Sidebar");
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? t("themeLight") : t("themeDark")}
      title={dark ? t("themeLight") : t("themeDark")}
      className={`${BAR_BUTTON} inline-flex size-9 pointer-coarse:size-11`}
    >
      {dark ? <Sun className="size-[1.1rem]" aria-hidden /> : <Moon className="size-[1.1rem]" aria-hidden />}
    </button>
  );
}

const MENU_ITEM =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground pointer-coarse:py-3";

const LOCALE_NAMES: Record<string, string> = { ka: "ქართული", en: "English", pl: "Polski", hy: "Հայերեն" };

/** A small segmented control: one row of a label and its choices. */
function ChoiceRow<T extends string>({
  label,
  value,
  choices,
  onChoose,
}: {
  label: string;
  value: T | undefined;
  choices: readonly { value: T; label: string; face: React.ReactNode }[];
  onChoose: (value: T) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-2.5 py-1.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <div role="radiogroup" aria-label={label} className="bg-muted flex rounded-md p-0.5 text-xs">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={choice.value === value}
            aria-label={choice.label}
            title={choice.label}
            onClick={() => onChoose(choice.value)}
            className={`flex h-6 cursor-pointer items-center justify-center rounded px-2 font-medium transition-colors pointer-coarse:h-9 pointer-coarse:px-3 ${
              choice.value === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {choice.face}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The person's own things: who they are, Profile, the shortcuts, Office's
 * tips, the language, the theme, Sign out.
 */
function UserMenu({ office }: { office: OfficeContext | null }) {
  const t = useTranslations("Sidebar");
  const locale = useLocale();
  const { userProfile, initials: profileInitials, displayName } = useUser();
  const half = useWorkspaceHalf();
  const router = useRouter();
  const localePathname = useLocalePathname();
  const { setHelpOpen } = useShortcuts();
  const { theme, setTheme } = useTheme();
  const resetTextTranslation = useTextTranslationStore((s) => s.reset);
  const resetDocumentTranslation = useDocumentTranslationStore((s) => s.reset);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  // Closes on a press anywhere else and on Escape, which hands focus back.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const name = userProfile ? displayName.trim() || userProfile.userName : (office?.userName ?? "");
  // A placeholder address from registering by phone: Profile asks for a real one.
  const needsEmail = Boolean(userProfile?.email?.toLowerCase().includes("example.com"));
  const login = userProfile ? (needsEmail ? "" : userProfile.email) || userProfile.phoneNUmber || "" : (office?.userLogin ?? "");
  // The stored profile is only known in the browser; before that, Office's name.
  const initials =
    profileInitials ||
    (office?.userName ?? "").split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0] ?? "").join("").toUpperCase();

  const switchLocale = (next: string) => {
    setOpen(false);
    // With the query string, so the filters on screen stay.
    if (next !== locale) router.replace(`${localePathname}${window.location.search}`, { locale: next });
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("userMenu")}
        className={`${BAR_BUTTON} relative inline-flex h-9 gap-2 px-1.5 pointer-coarse:h-11`}
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">
          {initials || <User className="size-4" aria-hidden />}
        </span>
        {name && <span className="hidden max-w-40 truncate text-sm font-medium lg:inline">{name}</span>}
        {needsEmail && (
          <span className="absolute top-1 left-6 size-2 rounded-full bg-amber-400" aria-hidden />
        )}
      </button>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-float-2">
          {(name || login) && (
            <div className="border-b px-2.5 pt-1.5 pb-2.5">
              {name && <p className="truncate text-sm font-medium">{name}</p>}
              {login && <p className="truncate text-xs text-muted-foreground">{login}</p>}
            </div>
          )}
          <div className="pt-1.5">
            <WorkspaceLink half="translate" href="/profile" onClick={() => setOpen(false)} className={MENU_ITEM}>
              <User className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{t("profile")}</span>
              {needsEmail && <span className="size-2 rounded-full bg-amber-500" aria-hidden />}
            </WorkspaceLink>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setHelpOpen(true);
              }}
              className={`${MENU_ITEM} hidden md:flex`}
            >
              <Keyboard className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{t("keyboardShortcuts")}</span>
            </button>
            {/* On a phone the chat's launcher is hidden inside the app (every edge
                is taken; see deferredTrackers.ts): it opens from here instead.
                Signed in to Office there is no launcher until the chat is asked for. */}
            {half === "translate" && <button
              type="button"
              onClick={() => {
                setOpen(false);
                const crisp = (window as unknown as { $crisp?: unknown[][] }).$crisp;
                crisp?.push(["do", "chat:show"]);
                crisp?.push(["do", "chat:open"]);
              }}
              className={office ? MENU_ITEM : `${MENU_ITEM} md:hidden`}
            >
              <MessageCircle className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{t("chat")}</span>
            </button>}
            {office && <OfficeTipsMenuItems office={office} className={MENU_ITEM} onSelect={() => setOpen(false)} />}
            <div className="my-1.5 border-y py-1">
              <ChoiceRow
                label={t("language")}
                value={locale}
                choices={routing.locales.map((l) => ({ value: l as string, label: LOCALE_NAMES[l] ?? l, face: l.toUpperCase() }))}
                onChoose={switchLocale}
              />
              <ChoiceRow
                label={t("theme")}
                value={mounted ? theme : undefined}
                choices={[
                  { value: "light", label: t("themeLight"), face: <Sun className="size-3.5" aria-hidden /> },
                  { value: "dark", label: t("themeDark"), face: <Moon className="size-3.5" aria-hidden /> },
                  { value: "system", label: t("themeSystem"), face: <Monitor className="size-3.5" aria-hidden /> },
                ]}
                onChoose={setTheme}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                resetTextTranslation();
                resetDocumentTranslation();
                // They carry client names: not for the next person at this browser.
                forgetRecentOrders();
                signOutEverywhere(locale);
              }}
              className={MENU_ITEM}
            >
              <LogOut className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{t("logout")}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
