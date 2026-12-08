"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { useAuthStore } from "@/features/auth/store/authStore";
import { WEB_SESSIONS, sessionPost } from "@/features/auth/lib/webSession";
import { OFFICE_ORIGINS, officeAddress } from "../lib/officeLinks";
import { AuthStatus } from "@/shared/auth-ui/components";

/**
 * The second half of signing out of Suliko Office: Office has ended its own
 * session and sends the browser here, so suliko.ge — the sign-in both share —
 * forgets the person too. Then on to `return_to`, if it is an Office address.
 *
 * Done at once only when Office sent them (the referrer says so). A link from
 * anywhere else asks first, so no other site can sign people out by linking here.
 */
export default function OfficeSignOut() {
  const t = useTranslations("OfficeSso");
  const locale = useLocale();
  const params = useSearchParams();
  const [confirming, setConfirming] = useState(false);
  const started = useRef(false);

  const next = officeAddress(params.get("return_to")) ?? `/${locale}/sign-in`;

  const signOut = useCallback(() => {
    if (WEB_SESSIONS) void sessionPost("sign-out", undefined, { keepalive: true }).catch(() => undefined);
    useAuthStore.getState().reset();
    window.location.replace(next);
  }, [next]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let fromOffice = false;
    try {
      fromOffice = OFFICE_ORIGINS.includes(new URL(document.referrer).origin);
    } catch {
      fromOffice = false;
    }
    if (fromOffice || !useAuthStore.getState().token) {
      signOut();
    } else {
      setConfirming(true);
    }
  }, [signOut]);

  if (!confirming) {
    return <AuthStatus kind="info" busy title={t("signingOut")} />;
  }

  return (
    <AuthStatus kind="info" title={t("signOutTitle")} body={t("signOutBody")}>
      <button type="button" className="au-btn" onClick={signOut}>
        {t("signOut")}
      </button>
      <a className="au-btn gh" href={`/${locale}/document`}>
        {t("stay")}
      </a>
    </AuthStatus>
  );
}
