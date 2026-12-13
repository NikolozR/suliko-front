import { Suspense } from "react";

import { requireAdminPage } from "@/features/admin/access";
import { TranslationsView } from "@/features/admin/console/TranslationsView";

/** This week's translation jobs, with failures and the ones still running. */
export default async function AdminTranslationsPage() {
  await requireAdminPage("/admin/translations");
  return (
    <Suspense>
      <TranslationsView />
    </Suspense>
  );
}
