"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/features/auth/store/authStore";
import { secondsLeft } from "@/features/auth/lib/webSession";

/** Coming back to the tab checks again, but not more often than this. */
const RECHECK_AFTER_MS = 5 * 60_000;

/**
 * Keeps an Office session ready behind Translate's screens, so that opening
 * Office needs no screen in between (`/app/api/auth/sso/background`).
 *
 * Runs once the suliko.ge access token is fresh, again each time that token is
 * renewed, and when the person comes back to the tab. When a session has been
 * started the server layout is refreshed, and the sidebar gains Office's modules.
 *
 * `hasOffice`: the server found a live session for this page, so the first
 * check is skipped.
 */
export default function OfficeSessionStarter({ hasOffice }: { hasOffice: boolean }) {
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const checkedAt = useRef(hasOffice ? Date.now() : 0);
  const checkedToken = useRef<string | null>(null);
  const skipFirst = useRef(hasOffice);

  useEffect(() => {
    const check = async () => {
      // An expired token is about to be renewed (SessionRefreshProvider), which runs this again.
      if (!token || (secondsLeft(token) ?? 0) <= 10) return;
      checkedAt.current = Date.now();
      checkedToken.current = token;
      try {
        const response = await fetch("/app/api/auth/sso/background", { method: "POST", cache: "no-store" });
        const result = (await response.json()) as { status?: string };
        if (result.status === "started") router.refresh();
      } catch {
        // Offline or down: opening Office still signs in by itself.
      }
    };

    if (skipFirst.current && token) {
      skipFirst.current = false;
      checkedToken.current = token;
    } else if (token !== checkedToken.current) {
      void check();
    }

    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - checkedAt.current > RECHECK_AFTER_MS) void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [token, router]);

  return null;
}
