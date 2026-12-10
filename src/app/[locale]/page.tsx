import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { hasLandingPage } from "@/shared/constants/products";
import { canonicalFor } from "@/shared/utils/legalPageMeta";
import LandingHeader from "@/shared/components/landing/LandingHeader";
import LandingHero from "@/shared/components/landing/LandingHero";
import LandingFx from "@/shared/components/landing/LandingFx";
import {
  LandingLogos,
  LandingSameDesign,
  LandingRun,
  LandingFeatures,
  LandingPrivacy,
  LandingApi,
  LandingPricing,
  LandingFaq,
  LandingClose,
  LandingFooter,
} from "@/shared/components/landing/LandingSections";
import "@/shared/components/landing/landing.css";
import LandingClientExtras from "./_LandingClientExtras";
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
 * The landing page in front of both products, on suliko.ge (Georgian) and
 * suliko.ai (English): "Show the magic". Fullscreen hero film, customer logos,
 * a drag slider over a translated brochure, one contract step by step, the
 * features, what happens to your documents, the API, pricing built around the
 * 10 gift pages, FAQ, an upload call to action and a footer with the company's
 * registered details. Styles live in components/landing/landing.css, copy in
 * messages under "Landing".
 *
 * Polish has no landing page: middleware sends its bare address on to
 * HOME_PRODUCT (keeping the query string), and the redirect here is just the
 * fallback for a request that reaches the route without passing through it.
 */
export default async function LocaleRoot({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  if (!hasLandingPage(locale)) {
    redirect({ href: "/", locale: "en" });
    return null;
  }
  setRequestLocale(locale);

  return (
    <div id="sl-root" className="sl">
      {/* Ads that point at the bare suliko.ge address used to land on Office, so they still count there. */}
      {locale === "ka" && <OfficeMetaPixel />}
      <LandingHeader />
      <main id="main-content">
        <LandingHero />
        <LandingLogos />
        <LandingSameDesign />
        <LandingRun />
        <LandingFeatures />
        <LandingPrivacy />
        <LandingApi />
        <LandingPricing />
        <LandingFaq />
        <LandingClose />
      </main>
      <LandingFooter />
      <LandingFx rootId="sl-root" />
      <LandingClientExtras />
    </div>
  );
}
