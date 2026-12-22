"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/features/auth/store/authStore";
import { secondsLeft } from "@/features/auth/lib/webSession";

/**
 * Draws the server's half of the shell again once the browser has a token the
 * server can use.
 *
 * The Office modules, the locks and the plan come from the server, which reads
 * the profile with the token cookie. When that token had expired (or was not
 * sent at all: a link from another site leaves a SameSite=Strict cookie out),
 * the server draws the page as for a visitor. The browser then renews the
 * token, but nothing told the server, and the module list stayed missing until
 * the next full load.
 *
 * One refresh per token, so a profile that still cannot be read (an outage)
 * does not loop.
 */
export default function ShellRefresh({ serverSignedIn }: { serverSignedIn: boolean }) {
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const triedWith = useRef<string | null>(null);

  useEffect(() => {
    if (serverSignedIn || !token || triedWith.current === token) return;
    // Expired: wait for the renewed one (SessionRefreshProvider).
    const left = secondsLeft(token);
    if (left !== null && left <= 0) return;
    triedWith.current = token;
    // The browser may have dropped the cookie and kept the stored token; this
    // writes the cookie again, or the refresh would come back the same.
    useAuthStore.getState().setToken(token);
    router.refresh();
  }, [serverSignedIn, token, router]);

  return null;
}
