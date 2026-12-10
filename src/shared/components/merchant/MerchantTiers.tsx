import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TIER_PRICE_GEL, type Tier } from "@/shared/entitlements";
import MerchantReveal from "./MerchantReveal";

/**
 * The tiers of Suliko, cheapest first. Each one includes the one before it
 * (src/shared/entitlements.ts); prices come from there so this table cannot
 * drift from them. Pay as you go has no price of its own: it is per page.
 */
const ROWS = [
  { key: "payg", tier: "free", href: "/document" },
  { key: "starter20", tier: "starter20", href: "/price" },
  { key: "starter50", tier: "starter50", href: "/price" },
  { key: "freelancer", tier: "freelancer", href: "/feedback", popular: true },
  { key: "bureau", tier: "bureau", href: "/feedback" },
] as const satisfies readonly { key: string; tier: Tier; href: string; popular?: boolean }[];

export default function MerchantTiers() {
  const t = useTranslations("Merchant.tiers");
  const cur = t("currency");

  return (
    <section id="pricing" className="scroll-mt-24 bg-background py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <MerchantReveal className="mx-auto max-w-2xl text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-suliko-default-color">
            {t("eyebrow")}
          </p>
          <h2 className="mt-3 text-balance text-[clamp(1.7rem,3.6vw,2.6rem)] font-medium tracking-[-0.02em]">
            {t("title")}
          </h2>
          <p className="mt-3 text-[15px] text-muted-foreground">{t("subtitle")}</p>
        </MerchantReveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ROWS.map((row, i) => {
            const gel = TIER_PRICE_GEL[row.tier];
            const prev = i > 0 ? t(`tiers.${ROWS[i - 1].key}.name`) : null;
            const popular = "popular" in row && row.popular;
            return (
              <div
                key={row.key}
                className={`relative flex flex-col rounded-2xl border bg-card p-6 ${
                  popular ? "border-suliko-default-color shadow-lg" : "border-border"
                }`}
              >
                {popular && (
                  <span className="absolute -top-3 left-6 rounded-full bg-suliko-default-color px-3 py-0.5 text-xs font-semibold text-white">
                    {t("popular")}
                  </span>
                )}
                <h3 className="text-lg font-semibold">{t(`tiers.${row.key}.name`)}</h3>
                <p className="mt-3 flex items-baseline gap-1">
                  {gel === null ? (
                    <span className="text-2xl font-semibold">{t(`tiers.${row.key}.price`)}</span>
                  ) : (
                    <>
                      <span className="text-3xl font-semibold">{gel}</span>
                      <span className="text-sm text-muted-foreground">
                        {cur} {t("perMonth")}
                      </span>
                    </>
                  )}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{t(`tiers.${row.key}.desc`)}</p>

                {prev && (
                  <p className="mt-5 text-[13px] font-medium text-foreground/80">
                    {t("includes", { prev })}
                  </p>
                )}
                <ul className={`${prev ? "mt-2" : "mt-5"} flex-1 space-y-2 text-sm`}>
                  {(t.raw(`tiers.${row.key}.features`) as string[]).map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-suliko-default-color" aria-hidden />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={row.href}
                  className={`mt-6 inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                    popular
                      ? "bg-suliko-default-color text-white hover:bg-suliko-default-hover-color"
                      : "border border-border hover:border-foreground/40"
                  }`}
                >
                  {t(`tiers.${row.key}.cta`)}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
