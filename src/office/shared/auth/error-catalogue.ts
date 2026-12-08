/**
 * The catalogue of every message the sign-in flows can show on their own.
 *
 * One row per message: a stable `code` (for logs, support and tests), the key
 * of its text in `auth.errors` (ka and en live in messages/), what the person
 * should do next (`action`) and how loudly it is shown (`severity`).
 *
 * What the API itself says (a weak password, a dead link) is not listed here:
 * it is already written for the person and is passed through unchanged.
 *
 * `scripts/check-auth-errors.mjs` keeps this file and both message files in
 * step: a message without a row, a row without a message, a missing language,
 * a dash in the copy or mismatched placeholders fails the check.
 */

/** What the person should do next. */
export type ErrorAction =
  | "fix" //          change what they typed
  | "retry" //        nothing is wrong with the input, try again
  | "wait" //         rate limited: try again after a pause
  | "new-link" //     ask for a fresh email link
  | "contact" //      only a person at Suliko can help
  | "choose"; //      pick one of the offered options

/** `warning` and `info` are announced politely, `error` at once. */
export type ErrorSeverity = "error" | "warning" | "info";

export interface ErrorEntry {
  /** Stable machine name, snake_case. Never reused for another meaning. */
  code: string;
  action: ErrorAction;
  severity: ErrorSeverity;
}

export const AUTH_ERRORS = {
  // Missing or malformed input
  enterUsername: { code: "username_required", action: "fix", severity: "error" },
  enterPassword: { code: "password_required", action: "fix", severity: "error" },
  enterOrganisation: { code: "organisation_required", action: "fix", severity: "error" },
  enterLogin: { code: "login_required", action: "fix", severity: "error" },
  enterIdentifier: { code: "identifier_required", action: "fix", severity: "error" },
  enterCode: { code: "code_required", action: "fix", severity: "error" },
  enterOrganisationName: { code: "organisation_name_required", action: "fix", severity: "error" },
  enterName: { code: "name_required", action: "fix", severity: "error" },
  enterEmail: { code: "email_required", action: "fix", severity: "error" },
  enterCurrentPassword: { code: "current_password_required", action: "fix", severity: "error" },
  choosePassword: { code: "password_choose", action: "fix", severity: "error" },
  chooseNewPassword: { code: "new_password_choose", action: "fix", severity: "error" },
  passwordsDontMatch: { code: "passwords_mismatch", action: "fix", severity: "error" },
  newPasswordsDontMatch: { code: "new_passwords_mismatch", action: "fix", severity: "error" },
  bureauName: { code: "bureau_name_invalid", action: "fix", severity: "error" },
  choosePlan: { code: "plan_required", action: "choose", severity: "error" },
  chooseOne: { code: "choice_required", action: "choose", severity: "error" },

  // Wrong answers
  invalidCredentials: { code: "invalid_credentials", action: "fix", severity: "error" },
  invalidCode: { code: "invalid_code", action: "fix", severity: "error" },
  emailTaken: { code: "email_taken", action: "fix", severity: "error" },
  bureauPlanLocked: { code: "bureau_plan_locked", action: "choose", severity: "info" },
  personalPlanLocked: { code: "personal_plan_locked", action: "choose", severity: "info" },
  freelancerAccount: { code: "freelancer_account_label", action: "choose", severity: "info" },

  // Rate limits
  tooManyAttempts: { code: "too_many_attempts", action: "wait", severity: "warning" },
  tooManyCodes: { code: "too_many_codes", action: "wait", severity: "warning" },
  tooManySignups: { code: "too_many_signups", action: "wait", severity: "warning" },
  tooManyResets: { code: "too_many_resets", action: "wait", severity: "warning" },

  // Dead links
  missingToken: { code: "link_token_missing", action: "new-link", severity: "error" },
  verifyEmailMissingToken: { code: "verify_token_missing", action: "new-link", severity: "error" },
  invitationLinkInvalid: { code: "invitation_link_invalid", action: "contact", severity: "error" },

  // Our side or the network
  unreachable: { code: "unreachable", action: "retry", severity: "error" },
  serviceUnavailable: { code: "service_unavailable", action: "retry", severity: "warning" },
  deletionPending: { code: "deletion_pending", action: "contact", severity: "warning" },
} as const satisfies Record<string, ErrorEntry>;

export type AuthErrorKey = keyof typeof AUTH_ERRORS;

/** What an action returns next to the text: how to show it and what comes next. */
export interface ErrorMeta {
  code: string;
  action: ErrorAction;
  severity: ErrorSeverity;
}

export function errorMeta(key: AuthErrorKey): ErrorMeta {
  const { code, action, severity } = AUTH_ERRORS[key];
  return { code, action, severity };
}
