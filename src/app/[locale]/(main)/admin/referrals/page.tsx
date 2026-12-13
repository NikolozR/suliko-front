import { requireAdminPage } from "@/features/admin/access";
import { PageHead } from "@/features/admin/console/ui";
import { serverAdminGet } from "@/features/admin/console/server";
import ReferralsTab from "../referrals-tab";
import type { User } from "../referral-types";

/**
 * Who invited whom. The tree needs everyone, our accounts included (a chain
 * through one of them must stay whole), so this one screen reads the full list.
 */
export default async function AdminReferralsPage() {
  await requireAdminPage("/admin/referrals");
  const data = await serverAdminGet<User[] | { items: User[] }>("/User");
  const users = Array.isArray(data) ? data : (data?.items ?? []);
  return (
    <div className="max-w-[1320px]">
      <PageHead title="Referrals" note="Who invited whom, through referral codes." />
      {data === null ? <p className="text-destructive text-sm">The users could not be loaded.</p> : <ReferralsTab users={users} />}
    </div>
  );
}
