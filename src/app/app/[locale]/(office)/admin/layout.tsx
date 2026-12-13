// Owned by suliko-front: the one admin console around Office's admin screens.
import { ClientMessages } from "@office/i18n/client-messages";
import { adminAccess, adminNavLabels } from "@/features/admin/access";
import { ConsoleShell } from "@/features/admin/console/ConsoleShell";
import { consoleInternal } from "@/features/admin/console/server";

/** This section's client components need platform on top of the shared set. */
export default async function PlatformLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [access, labels, internal] = await Promise.all([adminAccess(), adminNavLabels(locale), consoleInternal()]);
  return (
    <ClientMessages locale={locale} extra={["platform"]}>
      <ConsoleShell locale={locale} zone="office" access={access} internal={internal} labels={labels}>
        {children}
      </ConsoleShell>
    </ClientMessages>
  );
}
