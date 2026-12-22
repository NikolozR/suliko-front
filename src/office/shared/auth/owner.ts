/**
 * Whose Office session this browser holds.
 *
 * Office's session is a cookie of its own, started from the suliko.ge sign-in
 * but not tied to it: when that sign-in ended, or another person signed in on
 * the same browser, the Office cookie stayed and showed the first person's
 * workspace. So the suliko.ge user id is kept beside it (OWNER_COOKIE), and
 * middleware.ts drops an Office session that is not the signed-in person's.
 *
 * Not a security boundary: the access token is read, not verified. The API
 * decides what a session may do; this only decides whether to keep the cookie.
 *
 * Pure, with nothing server-only in it: middleware and unit tests import it.
 */
export const OWNER_COOKIE = "suliko_office_owner";
export const LOGIN_TICKET_COOKIE = "suliko_login_ticket";
/** suliko.ge's access token, written by features/auth/store/authStore.ts. */
export const SULIKO_TOKEN_COOKIE = "token";

/** The user id in a suliko.ge access token, expired or not; null if unreadable. */
export function sulikoUserId(token: string | null | undefined): string | null {
  try {
    const payload = (token ?? "").split(".")[1];
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
    const id = claims.sub ?? claims.UserId;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

/**
 * Whether the Office cookies are left over from a sign-in that has ended, or
 * from another person's.
 *
 * An access token that has merely run out (every 30 minutes) is not an ended
 * sign-in: the cookie is still there and still names the person. Kept when
 * there is no telling:
 * - no owner recorded: started before this existed, or on a preview, whose
 *   suliko.ge sign-in is on another host;
 * - no token on a request from another site (a link in an email, the bank's
 *   return): the token cookie is SameSite=Strict, so the browser withholds it.
 */
export function isLeftoverOfficeSignIn(
  cookie: (name: string) => string | undefined,
  secFetchSite: string | null,
): boolean {
  const owner = cookie(OWNER_COOKIE);
  if (!owner) return false;
  const token = cookie(SULIKO_TOKEN_COOKIE);
  if (token) {
    const user = sulikoUserId(token);
    return user !== null && user !== owner;
  }
  return secFetchSite === "same-origin" || secFetchSite === "same-site" || secFetchSite === "none";
}
