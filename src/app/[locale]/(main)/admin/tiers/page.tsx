import { requireAdminPage } from "@/features/admin/access";
import TiersManager from "./tiers-manager";

/** Every user's tier, changed by hand until bank subscriptions are live. */
export default async function AdminTiersPage() {
  await requireAdminPage("/admin/tiers");
  return <TiersManager />;
}
