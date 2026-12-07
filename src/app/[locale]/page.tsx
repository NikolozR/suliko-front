import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { HOME_PRODUCT, hasLandingPage } from "@/shared/constants/products";
import { canonicalFor } from "@/shared/utils/legalPageMeta";
import MerchantHeader from "@/shared/components/merchant/MerchantHeader";
import MerchantHero from "@/shared/components/merchant/MerchantHero";
import MerchantSameDesign from "@/shared/components/merchant/MerchantSameDesign";
import MerchantHowItWorks from "@/shared/components/merchant/MerchantHowItWorks";
import MerchantFeatures from "@/shared/components/merchant/MerchantFeatures";
// import MerchantOfficeSection from "@/shared/components/merchant/MerchantOfficeSection"; // Office is not shown on the landing page
import MerchantDevelopers from "@/shared/components/merchant/MerchantDevelopers";
import MerchantClosingCta from "@/shared/components/merchant/MerchantClosingCta";
import MerchantFooter from "@/shared/components/merchant/MerchantFooter";
import PricingSection from "@/shared/components/PricingSection";
import LandingClientExtras from "./translate/_LandingClientExtras";
import OfficeMetaPixel from "@/features/sulikoOffice/components/OfficeMetaPixel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // Armenian keeps the layout's title and description.
  if (locale !== "ka" && locale !== "en") return {};

  const t = await getTranslations({ locale, namespace: "Merchant.meta" });
  const title = t("title");
  const description = t("description");
  const canonical = canonicalFor(locale, "");
  const image = "/Suliko_logo_black.svg";

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical,
      languages: {
        ka: canonicalFor("ka", ""),
        en: canonicalFor("en", ""),
        // hy: `${canonicalFor("ka", "")}/hy`, // switched off
        "x-default": canonicalFor("ka", ""),
      },
    },
    openGraph: {
      type: "website",
      siteName: "Suliko",
      url: canonical,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: "Suliko" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * The landing page in front of both products, the same on suliko.ge (Georgian),
 * suliko.ai (English) and suliko.ge/hy (Armenian): one document moving through
 * upload, translate, format-in-Suliko and export in the core app, then into
 * Suliko Office, then a look at the API. Office and Translate both keep their
 * own full pages; this is the overview in front of them, built to feature the
 * promo video (silent loop as the hero background, full narrated cut in a
 * lightbox on "Watch the full video"). See memory note "suliko-merchant-site"
 * for the brief.
 *
 * Polish has no landing page: middleware sends its bare address on to
 * HOME_PRODUCT (keeping the query string), and the redirect here is just the
 * fallback for a request that reaches the route without passing through it.
 *
 * Real pricing (`PricingSection`) is reused as-is rather than restyled, so the
 * numbers shown are never a copy that can drift from the one place they're
 * actually maintained.
 */
export default async function LocaleRoot({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  if (!hasLandingPage(locale)) {
    redirect({ href: `/${HOME_PRODUCT}`, locale });
    return null;
  }
  setRequestLocale(locale);

  return (
    <div id="top" className="min-h-screen bg-background">
      {/* Ads that point at the bare suliko.ge address used to land on Office, so they still count there. */}
      {locale === "ka" && <OfficeMetaPixel />}
      <MerchantHeader />
      <main id="main-content">
        <MerchantHero />
        <MerchantSameDesign />
        <MerchantHowItWorks />
        <MerchantFeatures />
        {/* <MerchantOfficeSection /> */}
        <MerchantDevelopers />
        <PricingSection />
        <MerchantClosingCta />
      </main>
      <MerchantFooter />
      <LandingClientExtras />
    </div>
  );
}
