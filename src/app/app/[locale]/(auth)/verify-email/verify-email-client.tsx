"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { verifyEmailAction, type VerifyEmailState } from "@office/shared/auth/actions";
import { AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";

/**
 * Spends the confirmation link, once, as soon as this mounts.
 *
 * A client component so the token is spent exactly once regardless of how
 * many times React might render this tree — `useRef`, not a dependency on
 * `token`, guards the call itself. There is nothing for the visitor to type;
 * confirming an address is a one-click action, unlike `/reset-password`,
 * which waits for a password before it spends its token.
 */
export function VerifyEmailClient({ token }: { token: string }) {
  const t = useTranslations("auth");
  const [state, setState] = useState<VerifyEmailState | null>(null);
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    verifyEmailAction(token).then(setState);
  }, [token]);

  if (state === null) {
    return <StatusPage kind="info" busy title={t("verifyingEmail")} />;
  }

  if (state.error) {
    return (
      <StatusPage kind="warning" title={t("verifyEmailFailedTitle")} body={`${state.error} ${t("ui.linkReason")}`}>
        <AuthLinkButton href="/login">{t("backToLogin")}</AuthLinkButton>
      </StatusPage>
    );
  }

  return (
    <StatusPage kind="success" title={t("verifyEmailDoneTitle")} body={t("verifyEmailDoneBody")}>
      <AuthLinkButton
        href={state.tenantSlug ? `/login?org=${encodeURIComponent(state.tenantSlug)}` : "/login"}
      >
        {t("continueToLogin")}
      </AuthLinkButton>
    </StatusPage>
  );
}
