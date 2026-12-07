import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// The Passport tab is gone; old links and bookmarks land on a new translation.
export default async function PassportPage() {
  const locale = await getLocale();
  redirect({ href: "/text", locale });
}
