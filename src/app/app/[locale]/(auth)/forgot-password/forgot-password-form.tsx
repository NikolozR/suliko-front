"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { Link } from "@office/i18n/navigation";
import { type AuthFormState, forgotPasswordAction } from "@office/shared/auth/actions";
import {
  AuthField,
  AuthInput,
  AuthLinkButton,
  AuthNotice,
  RetryCountdown,
  SubmitButton,
} from "@office/shared/auth-ui/components";
import { IconMail } from "@office/shared/auth-ui/icons";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    forgotPasswordAction,
    {},
  );
  const [doneFor, setDoneFor] = useState<AuthFormState | null>(null);
  const waiting = Boolean(state.retryAfter) && doneFor !== state;

  // Success is reported identically whether or not the account exists, so
  // this panel is the end of the road either way — there is deliberately no
  // "we couldn't find that account" branch to fall back to.
  if (state.ok) {
    return (
      <div className="au-stack" style={{ gap: 12 }}>
        <div className="au-center">
          <div className="au-ico s"><IconMail size={26} /></div>
          <p className="au-title" role="status">{t("forgotSentTitle")}</p>
          <p className="au-sub" style={{ marginBottom: 8 }}>{t("forgotSentBody")}</p>
          <p className="au-hint">{t("forgotSentNote")}</p>
        </div>
        <AuthLinkButton variant="sec" href="/login">{t("backToSignIn")}</AuthLinkButton>
      </div>
    );
  }

  return (
    <form action={formAction} className="au-stack">
      <input type="hidden" name="locale" value={locale} />
      {state.retryAfter ? (
        <RetryCountdown seconds={state.retryAfter} message={state.error ?? ""} onDone={() => setDoneFor(state)} />
      ) : (
        state.error && <AuthNotice kind={state.severity ?? "error"}>{state.error}</AuthNotice>
      )}

      <AuthField label={t("email")} hint={t("forgotManagedNote")}>
        {({ id, describedBy, invalid }) => (
          <AuthInput
            id={id}
            name="email"
            type="email"
            defaultValue={state.values?.email ?? ""}
            autoComplete="username"
            autoFocus
            required
            aria-describedby={describedBy}
            invalid={invalid || state.field === "identifier"}
          />
        )}
      </AuthField>

      <div className="au-stack" style={{ gap: 4, marginTop: 4 }}>
        <SubmitButton disabled={waiting}>{t("forgotSubmit")}</SubmitButton>
        <Link className="au-btn gh" href="/login">{t("backToSignIn")}</Link>
      </div>
    </form>
  );
}
