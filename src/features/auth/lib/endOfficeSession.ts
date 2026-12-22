/**
 * End the Office session that came with a suliko.ge sign-in, in the background.
 * middleware.ts would drop the cookie on the next request anyway; this also
 * ends the session on the Office API. keepalive: the page may be leaving.
 */
export function endOfficeSession(): void {
  if (typeof window === "undefined") return;
  void fetch("/app/api/auth/sso/end", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => undefined);
}
