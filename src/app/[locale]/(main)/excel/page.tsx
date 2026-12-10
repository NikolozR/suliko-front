import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import XlsxTranslationPage from "@/features/translation/components/XlsxTranslationPage";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PageTitles" });
  return { title: t("excel") };
}

export default function ExcelPage() {
  return <XlsxTranslationPage />;
}
