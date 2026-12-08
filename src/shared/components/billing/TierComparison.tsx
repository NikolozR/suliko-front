import { Check, Lock } from "lucide-react";

import { TIERS, TIER_PRICE_GEL, tierRank, type Tier } from "@/shared/entitlements";

/**
 * The tiers side by side on the Billing page. Each includes everything in the
 * one before it. Until BOG subscriptions are live, a tier is changed by hand:
 * the button writes to sales.
 */

type Lang = "ka" | "en";

const COPY: Record<Lang, {
  title: string;
  subtitle: string;
  current: string;
  perMonth: (price: number) => string;
  payg: string;
  includes: string;
  ask: string;
  names: Record<Tier, string>;
  features: Record<Tier, string[]>;
}> = {
  en: {
    title: "Plans",
    subtitle: "Each plan includes everything in the one before it.",
    current: "Your plan",
    perMonth: (p) => `${p} GEL / month`,
    payg: "Pay as you go: no subscription, pay per page.",
    includes: "Includes the previous plan, plus:",
    ask: "Ask to switch",
    names: { free: "Free", starter20: "Starter 20", starter50: "Starter 50", freelancer: "Freelancer", bureau: "Bureau" },
    features: {
      free: ["Translate text, documents and passports", "History and projects", "Bureau assignments"],
      starter20: ["Monthly translation allowance", "Projects and basic tools"],
      starter50: ["Larger monthly allowance"],
      freelancer: ["Orders (up to 50 a month)", "Clients", "Finances and invoices", "Calculator and dashboard"],
      bureau: ["Up to 300 orders a month", "Translators and notaries", "Team and roles", "Reports and notifications"],
    },
  },
  ka: {
    title: "პაკეტები",
    subtitle: "ყოველი პაკეტი მოიცავს წინა პაკეტის ყველაფერს.",
    current: "თქვენი პაკეტი",
    perMonth: (p) => `${p} ლარი / თვე`,
    payg: "გადახდა გამოყენებით: გამოწერის გარეშე, გვერდების მიხედვით.",
    includes: "მოიცავს წინა პაკეტს და დამატებით:",
    ask: "პაკეტის შეცვლა",
    names: { free: "უფასო", starter20: "სტარტერი 20", starter50: "სტარტერი 50", freelancer: "ფრილანსერი", bureau: "ბიურო" },
    features: {
      free: ["ტექსტის, დოკუმენტებისა და პასპორტის თარგმნა", "ისტორია და პროექტები", "ბიუროების შეკვეთები"],
      starter20: ["ყოველთვიური თარგმანის ლიმიტი", "პროექტები და ძირითადი ფუნქციები"],
      starter50: ["გაზრდილი ყოველთვიური ლიმიტი"],
      freelancer: ["შეკვეთები (თვეში 50-მდე)", "კლიენტები", "ფინანსები და ინვოისები", "კალკულატორი და დაფა"],
      bureau: ["თვეში 300 შეკვეთამდე", "მთარგმნელები და ნოტარიუსები", "გუნდი და როლები", "რეპორტები და შეტყობინებები"],
    },
  },
};

export function TierComparison({
  locale,
  current,
  salesEmail,
}: {
  locale: string;
  /** Null on a page that does not know the person's plan: nothing is marked or locked. */
  current: Tier | null;
  salesEmail: string;
}) {
  const c = COPY[locale === "en" ? "en" : "ka"];
  return (
    <section aria-labelledby="billing-plans" className="mb-10">
      <h2 id="billing-plans" className="mb-1 text-lg font-semibold">
        {c.title}
      </h2>
      <p className="text-muted-foreground mb-4 text-sm">{c.subtitle}</p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {TIERS.map((tier) => {
          const price = TIER_PRICE_GEL[tier];
          const isCurrent = current !== null && tier === current;
          const above = current === null ? tier !== "free" : tierRank(tier) > tierRank(current);
          return (
            <li
              key={tier}
              aria-current={isCurrent ? "true" : undefined}
              className={`rounded-xl border p-4 ${isCurrent ? "border-primary ring-primary/30 ring-2" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">{c.names[tier]}</h3>
                {above && current !== null && <Lock className="text-muted-foreground size-4" aria-hidden />}
              </div>
              <p className="mt-1 text-sm tabular-nums">{price === null ? "0" : c.perMonth(price)}</p>
              {isCurrent && <p className="text-primary mt-1 text-xs font-medium">{c.current}</p>}
              {tier !== "free" && <p className="text-muted-foreground mt-3 text-xs">{c.includes}</p>}
              <ul className="mt-2 space-y-1.5 text-sm">
                {c.features[tier].map((line) => (
                  <li key={line} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              {above && (
                <a
                  href={`mailto:${salesEmail}?subject=${encodeURIComponent(`Suliko: ${c.names[tier]}`)}`}
                  className="text-primary mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline"
                >
                  {c.ask}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-muted-foreground mt-3 text-sm">{c.payg}</p>
    </section>
  );
}
