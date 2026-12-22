import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { OfficePage } from "@/shared/components/shell/OfficePage";
import { getBillingUsage } from "@office/features/billing/api";
import { TipsProvider } from "@office/features/onboarding-tips/tips-provider";
import { ClientMessages } from "@office/i18n/client-messages";
import { redirectTo } from "@office/i18n/navigation";
import { SessionGuard } from "@office/shared/auth-ui/session-guard";
import { signInAgain } from "@office/shared/auth/guards";
import { getSession } from "@office/shared/auth/session";
import { EmailVerificationBanner } from "@office/shared/components/shell/email-verification-banner";
import { FlashToast } from "@office/shared/components/shell/flash-toast";
import { UsageBanner, type ShellUsage } from "@office/shared/components/shell/usage-banner";
import { TimezoneProvider } from "@office/shared/components/timezone-context";

// Behind a sign-in: kept out of every index, and nobody's canonical page.
export const metadata: Metadata = { robots: { index: false, follow: false }, alternates: {} };

/**
 * Office's screens, inside the one shell of ../layout.tsx, which stays in place
 * while people move between these and Translate's.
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
  // endpoint in this state, so rendering the page would just show one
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

  // This month's orders against the account's package, for the warning from 80 percent. Only for those who can open
  // Billing: it must never be the reason the page fails.
  let usage: ShellUsage | null = null;
  if (session.permissions.includes("tenant.billing") && !session.modulesLocked) {
    try {
      const month = await getBillingUsage();
      usage = {
        orders: month.orders,
        included: month.included,
        level: month.level,
        blocked: month.blocked,
      };
    } catch {
      usage = null;
    }
  }

  return (
    <ClientMessages locale={locale}>
      <TimezoneProvider timeZone={session.timezone}>
        <TipsProvider initial={session.tips}>
          <OfficePage>
            {!session.emailVerified && <EmailVerificationBanner />}
            {usage && <UsageBanner usage={usage} />}
            {children}
          </OfficePage>
          <SessionGuard />
          {/* Reads the address, so it needs its own boundary. */}
          <Suspense fallback={null}>
            <FlashToast />
          </Suspense>
        </TipsProvider>
      </TimezoneProvider>
    </ClientMessages>
  );
}
