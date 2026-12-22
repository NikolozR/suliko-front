import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE_MARKER } from "@/features/auth/lib/webSession";
import { RENEWED_COOKIE, safeReturn } from "@office/shared/auth/renew";
import { API_BASE_URL } from "@/shared/constants/api";

/**
 * A stop for an Office page that needs a live suliko.ge access token and found
 * none (`requireSession`): renew it from the cookie only /api/session routes
 * receive, then go back to the page.
 *
 * Back by a page of our own, not a redirect: the token cookie is
 * SameSite=Strict, so on a visit that began on another site (a link in an
 * email) the browser withholds it through every redirect. A navigation this
 * page starts is ours, and carries it.
 */

/** As in ../[action]/route.ts, which keeps this cookie. */
const REFRESH_COOKIE = "suliko_rt";
const REFRESH_COOKIE_PATH = "/api/session";
/** Long enough to load the page again; after that a stale token may be renewed again. */
const RENEWED_SECONDS = 60;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const next = safeReturn(request.nextUrl.searchParams.get("next"));
  const href = next.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const response = new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>Suliko</title><meta http-equiv="refresh" content="0;url=${href}">`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

  // From another site the sign-in cookies are withheld here too: only go back,
  // as our own navigation, and look again.
  if (request.headers.get("sec-fetch-site") === "cross-site") return response;

  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(RENEWED_COOKIE, "1", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: RENEWED_SECONDS });

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  // The page's own marker goes when the person signs out. A cookie that
  // outlived the sign-out must not sign them back in.
  const signedIn = request.cookies.get("refreshToken")?.value === SESSION_COOKIE_MARKER;
  if (!process.env.WEB_SESSION_KEY || !refreshToken || !signedIn) return response;

  try {
    const answer = await fetch(`${API_BASE_URL}/web-session/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Web-Session-Key": process.env.WEB_SESSION_KEY },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!answer.ok) return response;
    const session = (await answer.json()) as { token: string; refreshToken: string; refreshTokenExpiresAt: string };
    const expires = new Date(session.refreshTokenExpiresAt);
    response.cookies.set(REFRESH_COOKIE, session.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: REFRESH_COOKIE_PATH,
      expires: Number.isNaN(expires.getTime()) ? undefined : expires,
    });
    // As authStore writes it: the page's own code reads and clears this one.
    response.cookies.set("token", session.token, { secure: true, sameSite: "strict", path: "/", maxAge: 30 * 24 * 60 * 60 });
  } catch (error) {
    console.error("[session] could not renew the access token", error);
  }
  return response;
}
