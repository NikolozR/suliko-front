// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";
import { pageTitle } from "@office/shared/lib/page-title";

import { VerifyEmailClient } from "./verify-email-client";

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = pageTitle("verifyEmail");

/**
 * Land on a signup confirmation link.
 *
 * Public — `middleware.ts` lists `/verify-email` in PUBLIC_PATHS, and this
 * renders whether or not the browser has a session: the link is often opened
 * on a different device from the one that is signed in.
 *
 * No session check, and the token is not pre-validated here — see
 * `VerifyEmailClient`, which spends it once the page has mounted.
 */
export default async function VerifyEmailPage({
  params,
  searchParams,
}: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  const query = await searchParams;
  const raw = query.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  if (!token) {
    return (
      <StatusPage kind="warning" title={t("verifyEmailMissingTitle")} body={t("verifyEmailMissingBody")}>
        <AuthLinkButton href="/login">{t("backToLogin")}</AuthLinkButton>
      </StatusPage>
    );
  }

  return <VerifyEmailClient token={token} />;
}
