import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { TierComparison } from "@/shared/components/billing/TierComparison";
import { COMPANY_EMAIL } from "@/shared/constants/company";

export const metadata: Metadata = {
  title: "Suliko",
  robots: { index: false, follow: false },
};

/**
 * The plans side by side, for anyone signed in or not. It needs no business
 * session, so a locked sidebar item can point here; it does not know the
 * person's plan, so it marks none (Billing, for those who have one, does).
 */
export default async function PlansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container mx-auto px-4 py-8">
      <TierComparison locale={locale} current={null} salesEmail={COMPANY_EMAIL} />
    </div>
  );
}
