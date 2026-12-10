"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { usePathname, useRouter } from "@office/i18n/navigation";
import { withBasePath } from "@office/shared/lib/base-path";

import "./auth-ui.css";

/** The API ends a session after 30 idle minutes; warn two minutes before. */
const IDLE_MS = 30 * 60 * 1000;
const WARN_MS = 2 * 60 * 1000;
const KEY = "suliko:last-activity";

/**
 * Warns before the idle limit and lets the person stay signed in. Activity in
 * any tab counts (shared through localStorage). If the session ends anyway,
 * goes to sign-in with the reason and the page to come back to.
 */
export function SessionGuard() {
  const t = useTranslations("auth.ui");
  const router = useRouter();
  const pathname = usePathname();
  const [left, setLeft] = useState<number | null>(null);
  const last = useRef(Date.now());
  const warned = useRef(false);
  const stayRef = useRef<HTMLButtonElement>(null);

  const touch = useCallback(() => {
    const now = Date.now();
    // Throttled: a mouse move must not hammer storage.
    if (now - last.current < 5000) return;
    last.current = now;
    try { localStorage.setItem(KEY, String(now)); } catch { /* private mode */ }
  }, []);

  const leave = useCallback(() => {
    // The i18n router adds the locale (and /app where Office is served under it).
    const from = pathname + location.search;
    router.replace(`/login?idle=1&from=${encodeURIComponent(from)}`);
  }, [router, pathname]);

  const stay = useCallback(async () => {
    last.current = Date.now();
    try { localStorage.setItem(KEY, String(last.current)); } catch { /* ignore */ }
    warned.current = false;
    setLeft(null);
    try {
      const r = await fetch(withBasePath("/api/auth/keepalive"), { method: "POST" });
      if (r.status === 401) leave();
    } catch { /* offline: the timer carries on */ }
  }, [leave]);

  useEffect(() => {
    // Resume from another tab's activity, but never from a stale one: a
    // stored time older than the limit belongs to an earlier session.
    try {
      const stored = Number(localStorage.getItem(KEY)) || 0;
      if (Date.now() - stored < IDLE_MS) last.current = stored;
      else localStorage.setItem(KEY, String(last.current));
    } catch { /* ignore */ }
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => addEventListener(e, touch, { passive: true }));
    const id = setInterval(() => {
      let seen = last.current;
      try { seen = Math.max(seen, Number(localStorage.getItem(KEY)) || 0); } catch { /* ignore */ }
      const idle = Date.now() - seen;
      if (idle >= IDLE_MS) return leave();
      if (idle >= IDLE_MS - WARN_MS) {
        warned.current = true;
        setLeft(Math.ceil((IDLE_MS - idle) / 1000));
      } else if (warned.current) {
        // Another tab was used: the warning is stale.
        warned.current = false;
        setLeft(null);
      }
    }, 1000);
    return () => {
      events.forEach((e) => removeEventListener(e, touch));
      clearInterval(id);
    };
  }, [touch, leave]);

  useEffect(() => {
    if (left !== null) stayRef.current?.focus();
  }, [left === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (left === null) return null;
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div className="auth-ui au-modal">
      <div className="au-card" role="alertdialog" aria-modal="true" aria-labelledby="sg-t" aria-describedby="sg-d" style={{ maxWidth: 360 }}>
        <h2 id="sg-t" className="au-title" style={{ textAlign: "left", fontSize: 20 }}>{t("guardTitle")}</h2>
        <p id="sg-d" className="au-sub" style={{ textAlign: "left", margin: "8px 0 18px" }}>
          {t("guardBody", { time })}
        </p>
        <div className="au-stack" style={{ gap: 4 }}>
          <button ref={stayRef} type="button" className="au-btn" onClick={stay}>{t("guardStay")}</button>
          <button type="button" className="au-btn gh" onClick={leave}>{t("guardOut")}</button>
        </div>
      </div>
    </div>
  );
}
