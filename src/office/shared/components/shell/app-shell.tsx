"use client";
// Owned by suliko-front: Office's screens inside the one shell (src/shared/components).

import { NextIntlClientProvider, useLocale, useMessages, useTranslations, type AbstractIntlMessages } from "next-intl";
import { usePathname } from "next/navigation";
import { Suspense, useMemo, type ReactNode } from "react";

import MobileBottomNav from "@/shared/components/MobileBottomNav";
import SessionRefreshProvider from "@/shared/components/SessionRefreshProvider";
import ShortcutsDialog from "@/shared/components/ShortcutsDialog";
import Sidebar from "@/shared/components/Sidebar";
import ShellRefresh from "@/shared/components/shell/ShellRefresh";
import Topbar from "@/shared/components/shell/Topbar";
import { useSidebarWidth } from "@/shared/hooks/useSidebarWidth";
import { isAdminPath } from "@/shared/nav/admin-path";
import type { ShellData } from "@/shared/nav/shell";
import { WorkspaceHalfProvider } from "@/shared/nav/WorkspaceLink";
import { ShortcutsProvider } from "@/shared/shortcuts/ShortcutsProvider";
import { TipsProvider, type TipsInitial } from "@office/features/onboarding-tips/tips-provider";
import { EmailVerificationBanner } from "@office/shared/components/shell/email-verification-banner";
import { NavigationProgress } from "@office/shared/components/shell/navigation-progress";
import { UsageBanner } from "@office/shared/components/shell/usage-banner";
import { TimezoneProvider } from "@office/shared/components/timezone-context";
import { cn } from "@office/shared/lib/utils";

interface AppShellProps {
  children: ReactNode;
  /** What the sidebar, the top bar and the phone bar are drawn from (shared/nav/shell.ts). */
  shell: ShellData;
  /** Translate's texts for those three: only Office's are loaded on Office's screens. */
  shellMessages: AbstractIntlMessages;
  /** The bureau's IANA timezone, provided to every client component below. */
  timeZone: string;
  /** Whether the signed-in user's address is confirmed: shows the banner. */
  emailVerified: boolean;
  /** First-run tips from the session; null from an API that predates them. */
  tips: TipsInitial | null;
}

/**
 * Office's signed-in area: the same sidebar, top bar and phone bar as on
 * Translate's screens, and what only Office has around its pages (its time
 * zone, first-run tips, the email and package banners).
 */
export function AppShell({ children, shell, shellMessages, timeZone, emailVerified, tips }: AppShellProps) {
  const tShell = useTranslations("shell");
  const locale = useLocale();
  // The shared pieces wrap Office's own components in these. They are already
  // on the page, so the layout does not send them a second time.
  const officeMessages = useMessages();
  const office = useMemo(
    () => (shell.office ? { ...shell.office, messages: officeMessages } : null),
    [shell.office, officeMessages],
  );
  // The admin console has its own sections: no workspace sidebar or phone bar there.
  const admin = isAdminPath(usePathname());
  useSidebarWidth();

  const shared = (piece: ReactNode) => (
    <NextIntlClientProvider locale={locale} messages={shellMessages}>
      {piece}
    </NextIntlClientProvider>
  );

  return (
    <WorkspaceHalfProvider half="office">
      <TimezoneProvider timeZone={timeZone}>
        <TipsProvider initial={tips}>
          <ShortcutsProvider>
            <SessionRefreshProvider />
            <ShellRefresh serverSignedIn={Boolean(shell.userProfile)} />
            <div className="bg-canvas-tint min-h-screen">
              {/* First thing a keyboard reaches: past the top bar and the sidebar,
                  straight to the page (audit F14). Hidden until focused. */}
              <a
                href="#content"
                className="bg-background text-foreground sr-only z-[100] rounded-md px-4 py-2 text-sm font-medium shadow-md focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
              >
                {tShell("skipToContent")}
              </a>

              {/* Reads the search params, which needs a boundary of its own. */}
              <Suspense fallback={null}>
                <NavigationProgress />
              </Suspense>

              {shared(
                <>
                  <Topbar initiallySignedIn office={office} />
                  <Sidebar
                    initialUserProfile={shell.userProfile}
                    modules={shell.modules}
                    hasOffice={Boolean(office)}
                    usage={office?.usage}
                    currentTier={shell.tier}
                  />
                </>,
              )}

              <main
                id="content"
                // Focusable by the skip link only, so focus really moves past the
                // navigation rather than just the scroll position.
                tabIndex={-1}
                className={cn(
                  "min-h-screen pt-14 outline-none",
                  // Room for the phone's bottom bar, so the end of a page is not
                  // hidden behind it. Zero from `md` up.
                  !admin && "pb-[var(--bottom-bar)]",
                  // The sidebar's width (shared/nav/sidebar-width.ts). None below
                  // `md`, where the panel is a drawer over the page.
                  !admin && "md:pl-[var(--sidebar-width-md)] lg:pl-[var(--sidebar-width-lg)]",
                  // On paper there is no chrome to make room for.
                  "print:min-h-0 print:p-0",
                )}
              >
                <div className={admin ? "print:p-0" : "mx-auto max-w-[1600px] px-4 py-6 md:px-6 print:max-w-none print:p-0"}>
                  {!emailVerified && <EmailVerificationBanner />}
                  {office?.usage && <UsageBanner usage={office.usage} />}
                  {children}
                </div>
              </main>

              {/* After `main` in the document, as it is on the screen, so the skip
                  link and the reading order stay put. */}
              {shared(
                <>
                  <MobileBottomNav office={office} modules={shell.modules} currentTier={shell.tier} />
                  <ShortcutsDialog />
                </>,
              )}
            </div>
          </ShortcutsProvider>
        </TipsProvider>
      </TimezoneProvider>
    </WorkspaceHalfProvider>
  );
}
