import { LogOut } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { redirectTo } from "@office/i18n/navigation";
import { AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";
import { safeNextPath } from "@office/shared/auth/next-path";
import { getSession } from "@office/shared/auth/session";
import { ssoStartHref, ssoStartPath } from "@office/shared/auth/sso";
import { pageTitle } from "@office/shared/lib/page-title";

export const generateMetadata = pageTitle("login");

/**
 * There is no sign-in form here: Suliko has one sign-in, suliko.ge's. This
 * address only hands the browser on to it (and back, to where the person was
 * headed). Someone with something to read first — their session ended, a
 * problem on the way — sees one calm block with a single way in, so a failure
 * can never become a redirect loop.
 */
export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  const query = await searchParams;
  const one = (key: string) => {
    const value = query[key];
    return Array.isArray(value) ? value[0] : value;
  };
  // Where they were headed. Validated: only a same-site path survives.
  const next = safeNextPath(one("from") ?? one("next"));

  // Already signed in? Skip all of this. A half-authenticated session goes to
  // the challenge rather than the dashboard.
  const session = await getSession();
  if (session) {
    redirectTo(session.mfaSatisfied ? (next ?? "/dashboard") : "/two-factor", locale);
  }

  const ssoProblem = one("sso");
  const notice = query.invited
    ? t("inviteDone")
    : query.reset
      ? t("resetDone")
      : query.changed
        ? t("changedDone")
        : query.left
          ? t("leftDone")
          : query.deletion
            ? t("deletionRequestedDone")
            : null;
  const warning = query.idle
    ? t("ui.idleDone")
    : query.expired && ssoProblem !== "expired"
      ? t("loginExpired")
      : ssoProblem === "expired"
        ? t("ssoExpired")
        : ssoProblem === "unavailable"
          ? t("ssoUnavailable")
          : ssoProblem === "busy"
            ? t("ssoBusy")
            : ssoProblem === "deletion"
              ? t("errors.deletionPending")
              : ssoProblem
                ? t("ssoFailed")
                : null;

  // The ten minutes between suliko.ge and the chooser ran out: go round again,
  // once (the start route refuses a second restart in a row).
  if (query.expired && !notice && !warning) {
    redirect(ssoStartPath(locale, next, { retry: true }));
  }
  if (!notice && !warning && !query.signed_out) {
    redirect(ssoStartPath(locale, next));
  }

  if (query.signed_out && !warning) {
    return (
      <StatusPage kind="info" icon={<LogOut size={24} aria-hidden />} title={t("signedOut")} body={t("signedOutHint")}>
        <AuthLinkButton external href={ssoStartHref(locale, next)}>
          {t("signInAgain")}
        </AuthLinkButton>
        <AuthLinkButton external variant="sec" href={ssoStartHref(locale, next, { forceSignIn: true })}>
          {t("signInOther")}
        </AuthLinkButton>
      </StatusPage>
    );
  }

  return (
    <StatusPage
      kind={warning ? "warning" : "success"}
      title={warning ?? notice ?? t("signedOut")}
    >
      <AuthLinkButton external href={ssoStartHref(locale, next)}>
        {ssoProblem ? t("ui.retry") : t("signInAgain")}
      </AuthLinkButton>
    </StatusPage>
  );
}
