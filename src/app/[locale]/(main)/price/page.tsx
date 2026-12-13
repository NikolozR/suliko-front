import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PricingGrid } from "@/features/pricing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PageTitles" });
  return { title: t("pricing") };
}

export default function PricePackages() {
  const t = useTranslations("Pricing");

  // As tall as the screen between the top bar and, on a phone, the bottom bar.
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8.5rem)] w-full max-w-6xl flex-col justify-center gap-3 px-3 py-3 md:min-h-[calc(100dvh-3.5rem)] lg:gap-4 lg:px-7">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("validity")}</p>
      </div>

      {/* useSearchParams in the grid needs a boundary; the grid has no content of its own to wait for. */}
      <Suspense>
        <PricingGrid />
      </Suspense>
    </div>
  );
}
