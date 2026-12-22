// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { setRequestLocale } from "next-intl/server";

import { ClientMessages } from "@office/i18n/client-messages";
import { AuthShell } from "@office/shared/auth-ui/components";

/**
 * Unauthenticated shell. No sidebar, no topbar, no session lookup — this
 * layout must render for someone who has no session at all.
 */
export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <AuthShell>
      <ClientMessages locale={locale} extra={["auth"]}>
        {children}
      </ClientMessages>
    </AuthShell>
  );
}
