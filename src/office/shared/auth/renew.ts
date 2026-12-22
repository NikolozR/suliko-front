/** Set by /api/session/renew once it has tried, so a page does not send the browser there twice. */
export const RENEWED_COOKIE = "suliko_renewed";

/** Renew the suliko.ge access token, then come back to `next` (an address on this site). */
export function renewPath(next: string): string {
  return `/api/session/renew?${new URLSearchParams({ next })}`;
}

/** `next` if it is a page of this site, else the home page. */
export function safeReturn(next: string | null): string {
  return next && /^\/(ka|en|hy|pl)(\/[^\\\s]*)?$/.test(next) && !next.includes("//") ? next : "/";
}
