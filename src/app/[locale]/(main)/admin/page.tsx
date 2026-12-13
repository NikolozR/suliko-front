import { getLocale } from "next-intl/server";

import { redirect } from "@/i18n/navigation";
import { adminAccess, requireAdminPage } from "@/features/admin/access";
import type { Attention, Period, Summary } from "@/features/admin/console/api";
import { HomeView } from "@/features/admin/console/HomeView";
import { consoleInternal, officeHome, serverAdminGet } from "@/features/admin/console/server";

/**
 * The console's home: the figures against the period before, what needs
 * attention, the latest payments and users, and Suliko Office's bureaus.
 * Everything is read in parallel; the API keeps the figures for a minute.
 */
export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const locale = await getLocale();
  // The old tabbed page's addresses.
  if (query.tab === "referrals") redirect({ href: "/admin/referrals", locale });
  if (query.tab === "users") redirect({ href: "/admin/users", locale });

  const access = await adminAccess();
  if (!access.translate && !access.office) await requireAdminPage("/admin");

  const internal = await consoleInternal(query);
  const period: Period = "30d";
  const [summary, attention, office] = await Promise.all([
    access.translate ? serverAdminGet<Summary>(`/admin/summary?period=${period}&includeInternal=${internal}`) : null,
    access.translate ? serverAdminGet<Attention>(`/admin/attention?includeInternal=${internal}`) : null,
    access.office ? officeHome().catch(() => null) : null,
  ]);

  return (
    <HomeView
      locale={locale}
      access={access}
      initialPeriod={period}
      initialInternal={internal}
      initialSummary={summary}
      initialAttention={attention}
      office={office}
    />
  );
}
