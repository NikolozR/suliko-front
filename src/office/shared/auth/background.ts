import "server-only";

import { cookies } from "next/headers";

import type { LoginOptions } from "@office/shared/auth/actions";
import {
  getLastOrganisation,
  SESSION_MAX_AGE_SECONDS,
  setLastOrganisation,
  setLoginTicket,
  setSessionCookie,
} from "@office/shared/auth/cookies";
import { adminChoice, automaticChoice, landingFor, type LoginResponse } from "@office/shared/auth/landing";
import { SULIKO_TOKEN_COOKIE } from "@office/shared/auth/owner";
import { challengeFor, newAttempt } from "@office/shared/auth/sso";
import { api, ApiError } from "@office/shared/lib/api";
import { API_BASE_URL } from "@/shared/constants/api";
import { secondsLeft } from "@/features/auth/lib/webSession";

/**
 * Signing in to Office from this server, with nothing on screen.
 *
 * The browser used to carry the one-time code between suliko.ge and Office
 * (`sso.ts`), past a page that said "Opening Suliko…". Both halves are this
 * app now, so the server does the same exchange itself: a code for the
 * suliko.ge access token, redeemed at once with its PKCE verifier. The
 * backends see exactly the calls they saw before.
 *
 * Two callers:
 *   - `/api/auth/sso/start`, when someone opens an Office page without an
 *     Office session: signed in and sent straight to it.
 *   - `/api/auth/sso/background`, which Translate's screens call so that the
 *     session is there before anyone clicks.
 */

/** The person's suliko.ge access token, if it still has a few seconds to run. */
export async function liveAccessToken(): Promise<string | null> {
  const token = (await cookies()).get(SULIKO_TOKEN_COOKIE)?.value;
  return token && (secondsLeft(token) ?? 0) > 10 ? token : null;
}

/** Why an exchange did not work, as the login page's `?sso=` reasons. */
export type ExchangeFailure = "expired" | "busy" | "deletion" | "unavailable" | "failed";

/** Redeem a one-time code: the login ticket, and where the person may go with it. */
export async function exchangeCode(
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<{ ok: true; options: LoginOptions } | { ok: false; reason: ExchangeFailure }> {
  try {
    const options = await api<LoginOptions>("/api/v1/auth/sso/exchange", {
      method: "POST",
      authenticated: false,
      body: { code, code_verifier: verifier, redirect_uri: redirectUri },
    });
    return { ok: true, options };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return { ok: false, reason: "expired" };
      if (error.status === 429) return { ok: false, reason: "busy" };
      // They asked for this account to be deleted, and it is closed meanwhile.
      if (error.code === "account_deletion_pending") return { ok: false, reason: "deletion" };
      console.error(`[auth] sso exchange failed with ${error.status}: ${error.detail}`);
      return { ok: false, reason: error.status >= 500 ? "unavailable" : "failed" };
    }
    console.error("[auth] sso exchange unreachable", error);
    return { ok: false, reason: "unavailable" };
  }
}

/** A session in the one clear place to go, or null when the person has to pick. */
async function enterClearChoice(
  options: LoginOptions,
  next: string | null,
): Promise<{ session: LoginResponse; admin: boolean } | null> {
  // On the way to /admin a superuser goes into the organisation that makes
  // them one, whichever they entered last. That visit is not remembered as
  // "last": a plain sign-in should keep going to where they work.
  const admin = adminChoice(options, next);
  const choice = admin ?? automaticChoice(options, await getLastOrganisation());
  if (!choice) return null;
  try {
    const session = await api<LoginResponse>("/api/v1/auth/login/select", {
      method: "POST",
      authenticated: false,
      body: { ticket: options.ticket, ...choice },
    });
    return { session, admin: admin !== null };
  } catch (error) {
    // The chooser can still do it, and says why if it cannot.
    console.error("[auth] automatic organisation choice failed", error);
    return null;
  }
}

async function keepSession(session: LoginResponse, admin: boolean): Promise<void> {
  await setSessionCookie(session.session_token, SESSION_MAX_AGE_SECONDS);
  if (!admin) await setLastOrganisation(session.tenant_slug);
}

/**
 * The code is redeemed: start the session where the place to go is clear, or
 * keep the ticket for the chooser. Returns the (locale-less) path to go to.
 */
export async function finishSignIn(options: LoginOptions, next: string | null): Promise<string> {
  const entered = await enterClearChoice(options, next);
  if (entered) {
    await keepSession(entered.session, entered.admin);
    return landingFor(entered.session, next);
  }
  await setLoginTicket(options.ticket);
  return next ? `/choose-account?next=${encodeURIComponent(next)}` : "/choose-account";
}

/** `signed_out`: suliko.ge refused the access token. */
export type RedeemFailure = ExchangeFailure | "signed_out";

/** What the browser's round trip did, server to server. */
export async function redeemAccessToken(
  accessToken: string,
  callbackUrl: string,
): Promise<{ ok: true; options: LoginOptions } | { ok: false; reason: RedeemFailure }> {
  const { verifier } = newAttempt(null, "");
  let code: unknown;
  try {
    const response = await fetch(`${API_BASE_URL}/office/sso/code`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        redirectUri: callbackUrl,
        codeChallenge: challengeFor(verifier),
        codeChallengeMethod: "S256",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return { ok: false, reason: "signed_out" };
    if (response.status === 429) return { ok: false, reason: "busy" };
    if (!response.ok) {
      console.error(`[auth] sso code request refused with ${response.status}`);
      return { ok: false, reason: response.status >= 500 ? "unavailable" : "failed" };
    }
    code = ((await response.json()) as { code?: unknown } | null)?.code;
  } catch (error) {
    console.error("[auth] sso code request unreachable", error);
    return { ok: false, reason: "unavailable" };
  }
  if (typeof code !== "string") return { ok: false, reason: "unavailable" };
  return exchangeCode(code, verifier, callbackUrl);
}

export type QuietResult = "started" | "needs_person" | RedeemFailure;

/**
 * Start a session without the person having asked for Office: only one that is
 * usable as it is. A second factor, a password to replace, several workspaces
 * or none all wait for the person to open Office, where `finishSignIn` shows
 * the page for it. Nothing is ever created or chosen for them here.
 */
export async function startQuietly(accessToken: string, callbackUrl: string): Promise<QuietResult> {
  const redeemed = await redeemAccessToken(accessToken, callbackUrl);
  if (!redeemed.ok) return redeemed.reason;
  const entered = await enterClearChoice(redeemed.options, null);
  if (!entered) return "needs_person";
  const { session } = entered;
  if (session.mfa_required || session.mfa_enrolment_required || session.must_change_password) {
    // Not left behind half open: opening Office makes its own.
    await api("/api/v1/auth/logout", { method: "POST", token: session.session_token }).catch(() => undefined);
    return "needs_person";
  }
  await keepSession(session, false);
  return "started";
}
