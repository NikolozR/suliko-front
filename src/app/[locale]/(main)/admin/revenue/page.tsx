import { requireAdminPage } from "@/features/admin/access";
import { consoleInternal } from "@/features/admin/console/server";
import RevenueView from "./revenue-view";

/**
 * Revenue: the trend of confirmed card money and every payment behind it.
 * Our own accounts are left out unless asked for with ?internal=show, as on the dashboard.
 */
export default async function AdminRevenuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/revenue");
  const query = await searchParams;
  const status = typeof query.status === "string" ? query.status : undefined;
  return <RevenueView includeInternal={await consoleInternal(query)} initialStatus={status} />;
}
