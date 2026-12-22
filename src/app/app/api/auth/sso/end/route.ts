import { NextResponse } from "next/server";

import { clearOfficeSignIn, getSessionToken, officeSessionBelongsTo } from "@office/shared/auth/cookies";
import { SULIKO_TOKEN_COOKIE, sulikoUserId } from "@office/shared/auth/owner";
import { api } from "@office/shared/lib/api";
import { cookies } from "next/headers";

/**
 * suliko.ge's sign-in ended in the page (signed out, a refused refresh) or
 * passed to another person: end the Office session with it, on the API too.
 * Called in the background by features/auth/lib/endOfficeSession.ts.
 */
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("sec-fetch-site") !== "same-origin" && !sameOrigin(request)) {
    return new NextResponse(null, { status: 403 });
  }
  const done = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

  // Someone has signed in again meanwhile (another tab), and this is theirs.
  const user = sulikoUserId((await cookies()).get(SULIKO_TOKEN_COOKIE)?.value);
  if (user && (await officeSessionBelongsTo(user))) return done;

  if (await getSessionToken()) {
    try {
      await api("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Best effort, as on Office's own sign-out: the cookie goes regardless.
    }
  }
  await clearOfficeSignIn();
  return done;
}

/** For a browser that sends no Sec-Fetch-Site. */
function sameOrigin(request: Request): boolean {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(request.headers.get("origin") ?? "").host === host;
  } catch {
    return false;
  }
}
