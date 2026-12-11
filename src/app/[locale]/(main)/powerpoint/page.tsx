import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import OfficeTranslationPage from "@/features/translation/components/OfficeTranslationPage";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PageTitles" });
  return { title: t("powerpoint") };
}

export default function PowerPointPage() {
  return <OfficeTranslationPage kind="pptx" />;
}
