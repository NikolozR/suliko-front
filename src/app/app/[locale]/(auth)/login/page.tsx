// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { LogOut } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { Link, redirectTo } from "@office/i18n/navigation";
import { AuthCard, AuthLinkButton, AuthNotice, StatusPage } from "@office/shared/auth-ui/components";
import { safeNextPath } from "@office/shared/auth/next-path";
import { getSession } from "@office/shared/auth/session";
import { ssoEnabled, ssoStartHref, ssoStartPath } from "@office/shared/auth/sso";
import { pageTitle } from "@office/shared/lib/page-title";

import { LoginForm } from "./login-form";

export const generateMetadata = pageTitle("login");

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
  // Where they were headed when the middleware sent them here. Validated:
  // only a same-site path survives, so this cannot become an open redirect.
  const next = safeNextPath(one("from") ?? one("next"));

  // Already signed in? Skip the form. A half-authenticated session goes to
  // the challenge rather than the dashboard.
  const session = await getSession();
  if (session) {
    redirectTo(
      session.mfaSatisfied ? (next ?? "/dashboard") : "/two-factor",
      locale,
    );
  }

  // Changing a password revokes every session, so both flows land back here.
  // Without this the user is bounced to a login screen with no explanation,
  // which reads as the change having failed.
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
            : query.signed_out
              ? t("signedOut")
              : null;
  // The chooser's ten minutes ran out between the two steps, or the trip
  // through suliko.ge came back without a sign-in.
  const ssoProblem = one("sso");
  const warning = query.idle
    ? t("ui.idleDone")
    : query.expired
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

  // suliko.ge is where people sign in. Someone who simply landed here (a
  // bookmark, an expired session) goes straight there and, already signed in
  // on suliko.ge, straight back without seeing a form. Anyone with something
  // to read here — a notice, a problem, having just signed out — stays, so a
  // failure can never turn into a redirect loop.
  const sso = ssoEnabled();
  // The ten minutes between suliko.ge and the chooser ran out: go round again.
  // Where suliko.ge still knows the person this finishes without a word; where
  // it does not, they see its form. The start route allows one such restart in
  // a row and then lands here with a reason.
  if (sso && query.expired && !notice && !query.password) {
    redirect(ssoStartPath(locale, next, { retry: true }));
  }
  if (sso && !notice && !warning && !query.password) {
    redirect(ssoStartPath(locale, next));
  }

  // Having just signed out is not a success to celebrate: a quiet, centred
  // goodbye, not a green banner.
  const signedOut = Boolean(query.signed_out) && !query.password;

  // Just signed out, with suliko.ge to sign back in through: one calm block,
  // one clear way back and a quieter way to switch account.
  if (signedOut && sso && !warning) {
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
    <AuthCard title={t("title")} subtitle={t("subtitle")}>
      <div className="au-stack">
        {notice && (
          <AuthNotice kind={signedOut ? "info" : "success"}>{notice}</AuthNotice>
        )}
        {warning && (
          <AuthNotice
            kind="warning"
            action={
              ssoProblem && sso
                ? { label: t("ui.retry"), href: ssoStartHref(locale, next) }
                : undefined
            }
          >
            {warning}
          </AuthNotice>
        )}
        {sso ? (
          <>
            <div className="au-stack" style={{ gap: 8 }}>
              {/* A plain link: the route handler answers with a redirect off-site. */}
              <AuthLinkButton external href={ssoStartHref(locale, next)}>
                {t("continueWithSuliko")}
              </AuthLinkButton>
              <p className="au-hint au-center" style={{ margin: 0 }}>{t("ssoHint")}</p>
              <AuthLinkButton external variant="gh" href={ssoStartHref(locale, next, { forceSignIn: true })}>
                {t("ssoOtherAccount")}
              </AuthLinkButton>
            </div>
            {/* For the few accounts with no suliko.ge sign-in (platform staff),
                and as a way in should suliko.ge be down. */}
            {query.password ? (
              <>
                <div className="au-or">{t("ui.or")}</div>
                <LoginForm next={next ?? ""} />
              </>
            ) : (
              <div className="au-center">
                <Link className="au-link" href={`/login?password=1${next ? `&next=${encodeURIComponent(next)}` : ""}`}>
                  {t("ui.staffPassword")}
                </Link>
              </div>
            )}
          </>
        ) : (
          <LoginForm next={next ?? ""} />
        )}
      </div>
    </AuthCard>
  );
}
