import React from "react";
import { getLocale } from "next-intl/server";

import { adminAccess, adminNavLabels } from "@/features/admin/access";
import { ConsoleShell } from "@/features/admin/console/ConsoleShell";
import { consoleInternal } from "@/features/admin/console/server";

/**
 * The admin console inside the site's shell: its sections on the left, search
 * and the "our accounts" switch on top. Office's admin screens get the same
 * console from their own layout.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const [access, labels, internal] = await Promise.all([adminAccess(), adminNavLabels(locale), consoleInternal()]);

  return (
    <ConsoleShell locale={locale} zone="main" access={access} internal={internal} labels={labels}>
      {children}
    </ConsoleShell>
  );
}
