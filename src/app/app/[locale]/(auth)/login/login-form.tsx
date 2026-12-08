"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { Link } from "@office/i18n/navigation";
import { type AuthFormState, loginAction } from "@office/shared/auth/actions";
import {
  AuthField,
  AuthInput,
  AuthNotice,
  PasswordInput,
  RetryCountdown,
  SubmitButton,
} from "@office/shared/auth-ui/components";

/**
 * Step one of signing in: the person's email or phone number, and password —
 * the same ones they use on suliko.ge. Which organisation comes next, on the
 * chooser — one password covers them all.
 */
export function LoginForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, formAction] = useActionState<AuthFormState, FormData>(loginAction, {});
  const [doneFor, setDoneFor] = useState<AuthFormState | null>(null);
  const waiting = Boolean(state.retryAfter) && doneFor !== state;

  return (
    <form action={formAction} className="au-stack">
      {/* The server action redirects with the locale, so it needs to know it. */}
      <input type="hidden" name="locale" value={locale} />
      {/* Where to go once signed in — the page the session ran out on. */}
      <input type="hidden" name="next" value={next} />

      {state.retryAfter ? (
        <RetryCountdown seconds={state.retryAfter} message={state.error ?? ""} onDone={() => setDoneFor(state)} />
      ) : (
        state.error && <AuthNotice kind={state.severity ?? "error"}>{state.error}</AuthNotice>
      )}

      <AuthField label={t("loginName")}>
        {({ id, describedBy, invalid }) => (
          <AuthInput
            id={id}
            name="identifier"
            // Not type="email": a phone number is a valid sign-in.
            type="text"
            inputMode="email"
            defaultValue={state.values?.identifier ?? ""}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            required
            aria-describedby={describedBy}
            invalid={invalid || state.field === "identifier"}
          />
        )}
      </AuthField>

      <AuthField label={t("password")}>
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="password"
            autoComplete="current-password"
            required
            aria-describedby={describedBy}
            invalid={invalid || state.field === "password"}
          />
        )}
      </AuthField>

      <div className="au-stack" style={{ gap: 4, marginTop: 4 }}>
        <SubmitButton disabled={waiting}>{t("signIn")}</SubmitButton>
        {/* `local`: this form is the Office-only way in, so its reset is too. */}
        <Link className="au-btn gh" href="/forgot-password?local=1">
          {t("forgotPassword")}
        </Link>
      </div>
    </form>
  );
}
