import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { ClientMessages } from "@office/i18n/client-messages";
import { Toaster } from "@office/shared/components/ui/sonner";

// Behind a sign-in or leading to one: kept out of every index.
export const metadata: Metadata = { robots: { index: false, follow: false }, alternates: {} };

/**
 * Office's screens that take the whole window, without the shell: its sign-in
 * screens, the first-run screens (onboarding, welcome) and the full-screen editor.
 */
export default async function OfficeEntryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    // Each section's layout adds the messages of its own.
    <ClientMessages locale={locale}>
      {/* `data-office-page`: Office's own element styles (app/office.css). `contents`:
          the marker takes no part in the layout. */}
      <div data-office-page className="contents">{children}</div>
      <Toaster richColors closeButton position="top-center" />
    </ClientMessages>
  );
}
