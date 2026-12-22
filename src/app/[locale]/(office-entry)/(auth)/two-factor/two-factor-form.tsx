"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { Link } from "@office/i18n/navigation";
import { type AuthFormState, logoutAction, verifyMfaAction } from "@office/shared/auth/actions";
import {
  AuthField,
  AuthNotice,
  CodeInput,
  RetryCountdown,
  SubmitButton,
} from "@office/shared/auth-ui/components";

export function TwoFactorForm({
  username,
  next = "",
  stepUp = false,
}: {
  username: string;
  next?: string;
  stepUp?: boolean;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, formAction] = useActionState<AuthFormState, FormData>(verifyMfaAction, {});
  const [recovery, setRecovery] = useState(false);
  const [doneFor, setDoneFor] = useState<AuthFormState | null>(null);
  const waiting = Boolean(state.retryAfter) && doneFor !== state;

  return (
    <div className="au-stack">
      <p className="au-hint au-center" style={{ margin: 0 }}>{t("signedInAs", { username })}</p>

      <form action={formAction} className="au-stack">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />

        {state.retryAfter ? (
          <RetryCountdown seconds={state.retryAfter} message={state.error ?? ""} onDone={() => setDoneFor(state)} />
        ) : (
          state.error && <AuthNotice kind={state.severity ?? "error"}>{state.error}</AuthNotice>
        )}

        {/* Remounted on mode change so the cells or the text box start empty. */}
        <AuthField
          key={recovery ? "recovery" : "app"}
          label={recovery ? t("ui.recoveryLabel") : t("code")}
          hint={recovery ? t("ui.recoveryHint") : t("codeHint")}
        >
          {({ id, describedBy }) => (
            <CodeInput id={id} describedBy={describedBy} recovery={recovery} invalid={state.field === "code"} />
          )}
        </AuthField>

        <SubmitButton disabled={waiting}>{t("verify")}</SubmitButton>
        <button type="button" className="au-btn gh" onClick={() => setRecovery((v) => !v)}>
          {recovery ? t("ui.useApp") : t("ui.useRecovery")}
        </button>
      </form>

      {stepUp && (
        <Link className="au-btn gh" href="/dashboard">{t("stepUpBack")}</Link>
      )}

      {/* Escape hatch: without this, someone who cannot produce a code is
          stuck on this page with a valid half-session and no way back. */}
      <form action={logoutAction}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="au-btn gh">{t("useAnotherAccount")}</button>
      </form>
    </div>
  );
}
