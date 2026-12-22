// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
// (Changed here since: the one shell.)
import { translateMessages } from "@/shared/i18n/translateMessages";
import { loadShell } from "@/shared/nav/shell";
import { SIDEBAR_WIDTH_SCRIPT } from "@/shared/nav/sidebar-width";
import { setRequestLocale } from "next-intl/server";
import { headers } from "next/headers";
import { Suspense } from "react";

import { redirectTo } from "@office/i18n/navigation";
import { SessionGuard } from "@office/shared/auth-ui/session-guard";
import { getSession } from "@office/shared/auth/session";
import { signInAgain } from "@office/shared/auth/guards";
import { AppShell } from "@office/shared/components/shell/app-shell";
import { FlashToast } from "@office/shared/components/shell/flash-toast";

/**
 * Authenticated area.
 *
 * This is the real gate. `middleware.ts` only checks that a cookie exists —
 * it cannot validate the token without an API round trip on every request.
 * Here the session is actually resolved against the API, so an expired,
 * revoked or forged token lands the user back on the login page.
 */
export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const session = await getSession();

  // An ended session: sign in again and come back to this page (guards.ts).
  if (!session) return signInAgain(locale);

  // Password accepted, second factor still owed. The API refuses every
  // endpoint in this state, so rendering the shell would just show a page
  // full of errors.
  if (!session.mfaSatisfied) {
    redirectTo("/two-factor", locale);
  }

  // A tenant that signed up but never chose a plan is enforced as the
  // narrower one, which would silently hide half the product. Send them to
  // onboarding first.
  //
  // `/onboarding` deliberately lives OUTSIDE this route group. Inside it, this
  // redirect would fire on the onboarding screen itself and bounce forever —
  // and the screen has no use for a sidebar whose tabs depend on the choice it
  // is asking the user to make.
  if (session.onboardingRequired) {
    redirectTo("/onboarding", locale);
  }

  // Signed in on a password somebody else chose — an invite, or an admin
  // reset. The API refuses every endpoint behind a permission until it is
  // replaced, so rendering the shell would be a sidebar of dead ends.
  // `/welcome` sits outside this group for the same reason `/onboarding` does.
  if (session.mustChangePassword) {
    redirectTo("/welcome", locale);
  }

  // The same data as on Translate's screens, so the shell cannot differ. Its
  // figures (unread notifications, this month's orders) fall back to none.
  const [shell, shellMessages, nonce] = await Promise.all([
    loadShell(locale, { onOffice: true }),
    translateMessages(locale, ["Sidebar", "Projects", "Common", "A11y", "Shortcuts", "LockedDialog"]),
    headers().then((list) => list.get("x-nonce") ?? undefined),
  ]);

  return (
    <>
      {/* The sidebar's width, from the saved setting, before the page is drawn. */}
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SIDEBAR_WIDTH_SCRIPT }} />
      <AppShell
        // Office's messages are on the page already: AppShell puts them back in.
        shell={{ ...shell, office: shell.office && { ...shell.office, messages: {} } }}
        shellMessages={shellMessages}
        timeZone={session.timezone}
        emailVerified={session.emailVerified}
        tips={session.tips}
      >
        {children}
        <SessionGuard />
        {/* Reads the address, so it needs its own boundary. */}
        <Suspense fallback={null}>
          <FlashToast />
        </Suspense>
      </AppShell>
    </>
  );
}
