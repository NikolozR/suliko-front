import { Suspense } from "react";

import { requireAdminPage } from "@/features/admin/access";
import { UsersView } from "@/features/admin/console/UsersView";

/** Everyone on suliko.ge, a page at a time; a row opens the user drawer. */
export default async function AdminUsersPage() {
  await requireAdminPage("/admin/users");
  return (
    <Suspense>
      <UsersView />
    </Suspense>
  );
}
