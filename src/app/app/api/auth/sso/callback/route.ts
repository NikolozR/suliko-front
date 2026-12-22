// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { NextResponse } from "next/server";

import { exchangeCode, finishSignIn } from "@office/shared/auth/background";
import {
  sameState,
  appUrl,
  ssoCallbackUrl,
  takeAttempt,
} from "@office/shared/auth/sso";

/**
 * Back from suliko.ge with a one-time code. Checked against this browser's
 * attempt, redeemed by the API, and turned into the same login ticket a
 * password gives. Where the place to enter is clear — the organisation this
 * browser entered last, or the only one there is — the session is started
 * here and the chooser skipped; otherwise the chooser takes over.
 *
 * Every failure lands on the login page with a reason and WITHOUT the
 * automatic hop to suliko.ge, so a broken link can never become a loop.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const attempt = await takeAttempt();
  const locale = attempt?.locale ?? "ka";

  const back = (reason: string) => {
    const response = NextResponse.redirect(
      appUrl(`/${locale}/login?sso=${reason}`, url.origin),
    );
    response.headers.set("Cache-Control", "no-store");
    return response;
  };

  // No attempt: the cookie expired (a long detour on suliko.ge), or this
  // browser never started one — a link from somewhere else. Either way the
  // code is not this browser's to spend.
  if (!attempt) return back("expired");
  if (!sameState(attempt.state, url.searchParams.get("state")))
    return back("failed");

  const code = url.searchParams.get("code");
  if (!code) return back("failed");

  const exchanged = await exchangeCode(code, attempt.verifier, ssoCallbackUrl(url.origin));
  if (!exchanged.ok) return back(exchanged.reason);

  const path = await finishSignIn(exchanged.options, attempt.next);
  const response = NextResponse.redirect(appUrl(`/${locale}${path}`, url.origin));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
