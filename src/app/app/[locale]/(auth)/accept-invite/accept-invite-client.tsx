"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { acceptInvitationAction, type AcceptInvitationState } from "@office/shared/auth/actions";
import { AuthLinkButton, StatusPage } from "@office/shared/auth-ui/components";

/** Spends the invitation link once, as soon as this mounts — see `VerifyEmailClient`. */
export function AcceptInviteClient({ token }: { token: string }) {
  const t = useTranslations("auth.invite");
  const [state, setState] = useState<AcceptInvitationState | null>(null);
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    acceptInvitationAction(token).then(setState);
  }, [token]);

  if (state === null) {
    return <StatusPage kind="info" busy title={t("accepting")} />;
  }

  if (state.error) {
    return (
      <StatusPage kind="warning" title={t("failedTitle")} body={state.error}>
        <AuthLinkButton href="/login">{t("signIn")}</AuthLinkButton>
      </StatusPage>
    );
  }

  return (
    <StatusPage kind="success" title={t("doneTitle", { name: state.tenantName ?? "" })} body={t("doneBody")}>
      <AuthLinkButton href="/login">{t("signIn")}</AuthLinkButton>
    </StatusPage>
  );
}
