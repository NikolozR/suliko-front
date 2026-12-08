// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { getTranslations, setRequestLocale } from "next-intl/server";

import { redirectTo } from "@office/i18n/navigation";
import type { LoginOptions } from "@office/shared/auth/actions";
import { getLoginTicket } from "@office/shared/auth/cookies";
import { safeNextPath } from "@office/shared/auth/next-path";
import { ssoEnabled, ssoStartHref } from "@office/shared/auth/sso";
import { AuthCard } from "@office/shared/auth-ui/components";
import { api, ApiError } from "@office/shared/lib/api";
import { pageTitle } from "@office/shared/lib/page-title";

import { AccountChooser } from "./account-chooser";

export const generateMetadata = pageTitle("chooseAccount");

/**
 * Sign-in, step two: which organisation — or the personal account?
 *
 * Public in `middleware.ts`: there is a login ticket here (its own cookie),
 * not a session. The list is fetched again rather than carried from step one,
 * so a reload shows the current memberships, not the ones at sign-in.
 */
export default async function ChooseAccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth.choose");

  const query = await searchParams;
  const rawNext = Array.isArray(query.next) ? query.next[0] : query.next;
  const next = safeNextPath(rawNext) ?? "";

  const ticket = await getLoginTicket();
  if (!ticket) redirectTo("/login", locale);

  let options: LoginOptions | null = null;
  try {
    options = await api<LoginOptions>("/api/v1/auth/login/options", {
      method: "POST",
      authenticated: false,
      body: { ticket },
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  // Outside the try: a redirect is thrown, and must not be caught as an error.
  if (!options) redirectTo("/login?expired=1", locale);

  // Nothing to choose from yet: this is the registration, not a sign-in.
  const isNew = !options.personal_exists && options.organizations.length === 0;

  return (
    <AuthCard
      wide={isNew}
      title={isNew ? t("registeringLabel") : t("title")}
      subtitle={isNew ? `${t("stepOne")} · ${options.login}` : t("signedInAs", { login: options.login })}
    >
      <AccountChooser
        options={options}
        next={next}
        // Through suliko.ge, "a different account" means its sign-in form:
        // plain /login would hop through suliko.ge and come back as the
        // same person.
        otherAccountHref={
          ssoEnabled()
            ? ssoStartHref(locale, next || null, { forceSignIn: true })
            : null
        }
      />
    </AuthCard>
  );
}
