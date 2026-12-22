// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { getTranslations, setRequestLocale } from "next-intl/server";

import { redirectTo } from "@office/i18n/navigation";
import { safeNextPath } from "@office/shared/auth/next-path";
import { getSession } from "@office/shared/auth/session";
import { AuthCard } from "@office/shared/auth-ui/components";
import { pageTitle } from "@office/shared/lib/page-title";

import { SetupPanel } from "./setup-panel";

export const generateMetadata = pageTitle("twoFactorSetup");

/**
 * Where a privileged account without a second factor is held at sign-in, when
 * the API requires one (`MFA_REQUIRE_ENROLMENT`).
 *
 * Before this existed the only instruction such a user got was to run a
 * command on the server — a dead end for every customer, which is why the
 * requirement could never be switched on.
 */
export default async function TwoFactorSetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth.mfa");

  const query = await searchParams;
  const rawNext = Array.isArray(query.next) ? query.next[0] : query.next;
  const next = safeNextPath(rawNext) ?? "/dashboard";

  const session = await getSession();
  if (!session) redirectTo("/login", locale);
  // A factor exists already: this is the challenge, not setup.
  if (session.hasMfa && !session.mfaSatisfied)
    redirectTo("/two-factor", locale);
  if (session.hasMfa) redirectTo(next, locale);

  return (
    <AuthCard title={t("setupTitle")} subtitle={t("setupIntro")}>
      <SetupPanel next={next} />
    </AuthCard>
  );
}
