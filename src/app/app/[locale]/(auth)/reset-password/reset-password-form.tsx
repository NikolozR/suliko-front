"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { Link } from "@office/i18n/navigation";
import { type AuthFormState, resetPasswordAction } from "@office/shared/auth/actions";
import {
  AuthField,
  AuthNotice,
  PasswordInput,
  PasswordRules,
  SubmitButton,
} from "@office/shared/auth-ui/components";

export function ResetPasswordForm({
  token,
  isInvite = false,
  org = "",
}: {
  token: string;
  isInvite?: boolean;
  org?: string;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, formAction] = useActionState<AuthFormState, FormData>(resetPasswordAction, {});
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");

  return (
    <form action={formAction} className="au-stack">
      <input type="hidden" name="locale" value={locale} />
      {/* Carried through the form rather than held in state — it is a
          credential, and this way it never has to live in a React store. */}
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="invite" value={isInvite ? "1" : ""} />
      <input type="hidden" name="org" value={org} />

      {state.error && (
        <AuthNotice kind="error" action={{ label: t("requestNewLink"), href: "/forgot-password?local=1" }}>
          {state.error}
        </AuthNotice>
      )}

      <AuthField label={t("newPassword")}>
        {({ id, describedBy, invalid }) => (
          <>
            <PasswordInput
              id={id}
              name="password"
              autoComplete="new-password"
              autoFocus
              required
              minLength={12}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              aria-describedby={describedBy}
              invalid={invalid || state.field === "password"}
            />
          </>
        )}
      </AuthField>

      <AuthField label={t("confirmPassword")}>
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="confirm"
            autoComplete="new-password"
            required
            minLength={12}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-describedby={describedBy}
            invalid={invalid}
          />
        )}
      </AuthField>

      <PasswordRules value={pw} confirm={confirm} />

      <div className="au-stack" style={{ gap: 4, marginTop: 4 }}>
        <SubmitButton>{isInvite ? t("inviteSubmit") : t("resetSubmit")}</SubmitButton>
        <Link className="au-btn gh" href="/login">{t("ui.toSignIn")}</Link>
      </div>
    </form>
  );
}
