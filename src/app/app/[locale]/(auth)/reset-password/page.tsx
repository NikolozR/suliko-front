// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthCard, AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";
import { pageTitle } from "@office/shared/lib/page-title";

import { ResetPasswordForm } from "./reset-password-form";

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = pageTitle("resetPassword");

/**
 * Land on a reset link and choose a new password.
 *
 * Public — `middleware.ts` already lists `/reset-password` in PUBLIC_PATHS.
 *
 * The token is NOT validated here. Checking it on page load would spend it:
 * `consume()` is single-use by design, so a preflight check would burn the
 * link and the form would then fail. It is spent once, on submit.
 *
 * No session check either. Someone can legitimately arrive here signed in as
 * a different user, and the reset stands on the token alone.
 */
export default async function ResetPasswordPage({
  params,
  searchParams,
}: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  const query = await searchParams;
  const one = (key: string) => {
    const value = query[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const token = one("token");
  // An invitation is the same single-use link, sent to someone who has never
  // had a password here. Same form, words that fit the moment.
  const isInvite = one("invite") === "1";
  const org = one("org").toLowerCase();

  if (!token) {
    return (
      <StatusPage
        kind="warning"
        title={t("ui.usedTitle")}
        body={`${isInvite ? t("inviteLinkInvalidBody") : t("resetLinkInvalidBody")}`}
      >
        <AuthLinkButton href="/forgot-password?local=1">{t("ui.newLink")}</AuthLinkButton>
        <AuthLinkButton variant="gh" href="/login">{t("ui.toSignIn")}</AuthLinkButton>
      </StatusPage>
    );
  }

  return (
    <AuthCard
      title={isInvite ? t("inviteTitle") : t("resetTitle")}
      subtitle={isInvite ? t("inviteSubtitle") : t("resetSubtitle")}
    >
      <ResetPasswordForm token={token} isInvite={isInvite} org={org} />
    </AuthCard>
  );
}
