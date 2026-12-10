import { setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { ssoStartPath } from "@office/shared/auth/sso";

/**
 * Passwords and accounts live on suliko.ge alone: its sign-in form registers,
 * resets and signs in. Nothing is entered here, so old links and bookmarks
 * simply go there.
 */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  redirect(ssoStartPath(locale, null, { forceSignIn: true }));
}
