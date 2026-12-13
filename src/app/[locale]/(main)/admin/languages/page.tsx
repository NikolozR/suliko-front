import { requireAdminPage } from "@/features/admin/access";
import { PageHead } from "@/features/admin/console/ui";
import LanguageList from "../LanguageList";
import LanguageManager from "../LanguageManager";

/** The languages people can pick on suliko.ge. */
export default async function AdminLanguagesPage() {
  await requireAdminPage("/admin/languages");
  return (
    <div className="max-w-[1100px]">
      <PageHead title="Languages" note="The languages people can pick on suliko.ge." />
      <LanguageList />
      <LanguageManager />
    </div>
  );
}
