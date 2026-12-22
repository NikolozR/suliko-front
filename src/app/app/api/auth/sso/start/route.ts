// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { finishSignIn, liveAccessToken, redeemAccessToken } from "@office/shared/auth/background";
import { safeNextPath } from "@office/shared/auth/next-path";
import {
  appUrl,
  gatewayUrl,
  localeOrDefault,
  newAttempt,
  saveAttempt,
  SSO_COOKIE_PATH,
  ssoCallbackUrl,
} from "@office/shared/auth/sso";
import { BASE_PATH } from "@office/shared/lib/base-path";
import { SESSION_COOKIE_MARKER } from "@/features/auth/lib/webSession";

/** Set when a silent restart has been made, so a second one is refused. */
const RETRY_COOKIE = "suliko_sso_retried";
const RETRY_WINDOW_SECONDS = 120;

/** Next fetching a page ahead of a click, which must not sign anybody in. */
function isPrefetch(request: Request): boolean {
  const purpose = request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "";
  return request.headers.has("next-router-prefetch") || purpose.includes("prefetch");
}

/**
 * Begin signing in through suliko.ge.
 *
 * Someone signed in there already is signed in here on the spot, server to
 * server, and sent to the page they asked for (`shared/auth/background.ts`).
 * An access token that has run out is renewed on the way, by
 * `/api/session/office`, which comes back here with `renewed=1`.
 *
 * Everyone else: remember this attempt in an HttpOnly cookie and send the
 * browser to suliko.ge's gateway page. See `shared/auth/sso.ts`.
 */
export async function GET(request: Request): Promise<Response> {
  if (isPrefetch(request)) {
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }

  const url = new URL(request.url);
  const locale = localeOrDefault(url.searchParams.get("locale"));

  // The attempt is kept in a cookie on THIS host and checked on the callback's
  // host (APP_URL). Started anywhere else (the old app.suliko.ge address, www),
  // the cookie is never seen on the way back and the person lands on "took too
  // long". Start again on the callback's own host instead.
  // `hop` stops it going round twice should the two ever disagree about names.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const callback = new URL(ssoCallbackUrl(url.origin));
  if (host && callback.host !== host && !url.searchParams.has("hop")) {
    const target = new URL(`${BASE_PATH}/api/auth/sso/start`, callback.origin);
    url.searchParams.forEach((value, key) => target.searchParams.set(key, value));
    target.searchParams.set("hop", "1");
    const response = NextResponse.redirect(target);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  // `retry=1`: the app restarts the sign-in by itself after a ticket ran out,
  // which silently finishes where suliko.ge still knows the person. Once.
  // A second restart in a row would mean something is broken, and the page
  // says so instead of looping.
  if (url.searchParams.get("retry") === "1") {
    const store = await cookies();
    if (store.get(RETRY_COOKIE)) {
      store.set(RETRY_COOKIE, "", { path: SSO_COOKIE_PATH, maxAge: 0 });
      return NextResponse.redirect(appUrl(`/${locale}/login?sso=expired`, url.origin));
    }
    store.set(RETRY_COOKIE, "1", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: SSO_COOKIE_PATH,
      maxAge: RETRY_WINDOW_SECONDS,
    });
  }

  const next = safeNextPath(url.searchParams.get("next"));
  const forceSignIn = url.searchParams.get("prompt") === "login";
  const register = url.searchParams.get("mode") === "register";

  if (!forceSignIn && !register) {
    const go = (target: URL) => {
      const response = NextResponse.redirect(target);
      response.headers.set("Cache-Control", "no-store");
      return response;
    };
    const token = await liveAccessToken();
    const redeemed = token ? await redeemAccessToken(token, callback.toString()) : null;
    if (redeemed?.ok) {
      return go(appUrl(`/${locale}${await finishSignIn(redeemed.options, next)}`, url.origin));
    }
    // Signed in, but Office cannot be entered now: say why, with a way to try
    // again. The gateway page is only for signing in.
    if (redeemed && redeemed.reason !== "signed_out") {
      return go(appUrl(`/${locale}/login?sso=${redeemed.reason}`, url.origin));
    }

    const renewable = (await cookies()).get("refreshToken")?.value === SESSION_COOKIE_MARKER;
    if (renewable && !url.searchParams.has("renewed")) {
      const renew = new URL("/api/session/office", callback.origin);
      renew.searchParams.set("locale", locale);
      if (next) renew.searchParams.set("next", next);
      return go(renew);
    }
    // Not signed in, as far as this server can tell: the gateway page.
  }

  const attempt = newAttempt(next, locale);
  await saveAttempt(attempt);

  const target = gatewayUrl(attempt, ssoCallbackUrl(url.origin), {
    forceSignIn,
    register,
  });
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
