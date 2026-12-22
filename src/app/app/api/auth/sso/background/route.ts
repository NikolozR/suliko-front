import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { liveAccessToken, startQuietly } from "@office/shared/auth/background";
import { clearOfficeSignIn, getSessionToken, officeSessionBelongsTo } from "@office/shared/auth/cookies";
import { sulikoUserId } from "@office/shared/auth/owner";
import { getSession } from "@office/shared/auth/session";
import { SSO_COOKIE_PATH, ssoCallbackUrl } from "@office/shared/auth/sso";
import { api } from "@office/shared/lib/api";

/**
 * Start (or renew) the Office session behind Translate's screens, so Office is
 * already open by the time anyone clicks on it. Called with a plain fetch by
 * `OfficeSessionStarter`; answers `{ status }`, never an error page:
 *
 *   active        there is a live session already
 *   started       there is one now: the page should refresh its sidebar
 *   needs_person  a second factor, a new password, or a workspace to choose or
 *                 create: that waits until they open Office
 *   signed_out, unavailable, …  not now
 */

/** After an attempt that did not work: not again on every page. */
const PAUSE_COOKIE = "suliko_sso_pause";
const PAUSE_SECONDS = 10 * 60;

export async function POST(request: Request): Promise<Response> {
  const answer = (status: string, httpStatus = 200) =>
    NextResponse.json({ status }, { status: httpStatus, headers: { "Cache-Control": "no-store" } });

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || hostOf(request.headers.get("origin")) !== host) return answer("forbidden", 403);
  if (!process.env.OFFICE_API_BASE_URL) return answer("unavailable");

  // Office's sessions live on one address (APP_URL); on another name for this
  // site, opening Office moves the person there first (see the start route).
  const callback = ssoCallbackUrl(new URL(request.url).origin);
  if (new URL(callback).host !== host) return answer("unavailable");

  const token = await liveAccessToken();
  const who = sulikoUserId(token);
  if (!token || !who) return answer("signed_out");

  if (await officeSessionBelongsTo(who)) {
    try {
      const session = await getSession();
      if (session) return answer(session.mfaSatisfied ? "active" : "needs_person");
    } catch {
      return answer("unavailable");
    }
  } else if (await getSessionToken()) {
    // Somebody else's, or nobody knows whose: ended, not taken over.
    await api("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
    await clearOfficeSignIn();
  }

  // Per person: signing in as someone else does not wait.
  const store = await cookies();
  if (store.get(PAUSE_COOKIE)?.value === who) return answer("paused");

  const result = await startQuietly(token, callback);
  if (result !== "started") {
    store.set(PAUSE_COOKIE, who, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: SSO_COOKIE_PATH,
      maxAge: PAUSE_SECONDS,
    });
  }
  return answer(result);
}

function hostOf(origin: string | null): string | null {
  try {
    return origin ? new URL(origin).host : null;
  } catch {
    return null;
  }
}
