// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";
import { pageTitle } from "@office/shared/lib/page-title";

import { AcceptInviteClient } from "./accept-invite-client";

export const generateMetadata = pageTitle("acceptInvite");

/**
 * Land on an invitation from an organisation, for someone who already has an
 * account. Public in `middleware.ts`: the link is often opened on a device
 * that is not signed in. The token is spent by the client once mounted.
 */
export default async function AcceptInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth.invite");

  const query = await searchParams;
  const raw = query.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  if (!token) {
    return (
      <StatusPage kind="warning" title={t("missingTitle")} body={t("missingBody")}>
        <AuthLinkButton href="/login">{t("signIn")}</AuthLinkButton>
      </StatusPage>
    );
  }

  return <AcceptInviteClient token={token} />;
}
