"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Lock, X, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { DialogOverlay, DialogPortal } from "@/features/ui/components/ui/dialog";
import { TIER_PRICE_GEL, type Feature, type Tier } from "@/shared/entitlements";

type Lang = "ka" | "en";

/** What a locked module is for, and what the plan that has it unlocks. */
const FEATURE_COPY: Record<Feature, Record<Lang, { benefit: string; bullets: [string, string, string] }>> = {
  translations: {
    en: { benefit: "Run your translation orders from first call to delivery.", bullets: ["Orders with deadlines and statuses", "Files, translators and notes in one place", "Send finished work to the client"] },
    ka: { benefit: "აწარმოეთ თარგმანის შეკვეთები პირველი ზარიდან ჩაბარებამდე.", bullets: ["შეკვეთები ვადებითა და სტატუსებით", "ფაილები, მთარგმნელები და ჩანაწერები ერთ ადგილას", "მზა სამუშაოს გაგზავნა კლიენტისთვის"] },
  },
  clients: {
    en: { benefit: "Keep every client and their history in one list.", bullets: ["Client cards with contacts", "Every order of a client at a glance", "Search and filters"] },
    ka: { benefit: "ყველა კლიენტი და მათი ისტორია ერთ სიაში.", bullets: ["კლიენტის ბარათები კონტაქტებით", "კლიენტის ყველა შეკვეთა ერთად", "ძიება და ფილტრები"] },
  },
  finances: {
    en: { benefit: "See what you earned, what is owed and what is paid.", bullets: ["Invoices for clients", "Payments and balances", "Totals by month"] },
    ka: { benefit: "ნახეთ რა გაქვთ შემოსული, რა გმართებთ და რა არის გადახდილი.", bullets: ["ინვოისები კლიენტებისთვის", "გადახდები და ბალანსები", "ჯამები თვეების მიხედვით"] },
  },
  calculator: {
    en: { benefit: "Quote a job in seconds from pages, languages and urgency.", bullets: ["Price by pages and language pair", "Notary and urgency surcharges", "Quote straight into an order"] },
    ka: { benefit: "დაითვალეთ ფასი წამებში გვერდების, ენებისა და სისწრაფის მიხედვით.", bullets: ["ფასი გვერდებისა და ენების მიხედვით", "ნოტარიუსისა და სისწრაფის დანამატები", "ფასი პირდაპირ შეკვეთაში"] },
  },
  dashboard: {
    en: { benefit: "One screen for what needs your attention today.", bullets: ["Orders due soon", "Month at a glance", "Quick links to what is open"] },
    ka: { benefit: "ერთი ეკრანი იმისთვის, რასაც დღეს ყურადღება სჭირდება.", bullets: ["უახლოესი ვადები", "თვის მოკლე სურათი", "სწრაფი ბმულები ღია საქმეებზე"] },
  },
  translators: {
    en: { benefit: "Build your team of translators and hand work to them.", bullets: ["Translator profiles and language pairs", "Assign orders to translators", "Track who is working on what"] },
    ka: { benefit: "შექმენით მთარგმნელთა გუნდი და გადაეცით მათ სამუშაო.", bullets: ["მთარგმნელების პროფილები და ენები", "შეკვეთების მინიჭება მთარგმნელებზე", "ვინ რაზე მუშაობს"] },
  },
  notaries: {
    en: { benefit: "Keep the notaries you work with, ready for every order.", bullets: ["Notary list with contacts", "Attach a notary to an order", "Notarised copies tracked"] },
    ka: { benefit: "შეინახეთ ნოტარიუსები, რომლებთანაც მუშაობთ.", bullets: ["ნოტარიუსების სია კონტაქტებით", "ნოტარიუსის მიბმა შეკვეთაზე", "ნოტარიულად დამოწმებული ასლების კონტროლი"] },
  },
  notifications: {
    en: { benefit: "Never miss a change in your team's orders.", bullets: ["Alerts on status changes", "Unread badge in the top bar", "One feed for the whole team"] },
    ka: { benefit: "არ გამოგრჩეთ ცვლილება გუნდის შეკვეთებში.", bullets: ["შეტყობინება სტატუსის ცვლილებაზე", "წაუკითხავის ნიშანი ზედა ზოლში", "ერთი ლენტა მთელი გუნდისთვის"] },
  },
  reports: {
    en: { benefit: "Understand your business with numbers you can export.", bullets: ["Revenue and orders by period", "Per client and per translator", "Export to Excel"] },
    ka: { benefit: "გაიგეთ თქვენი ბიზნესის მდგომარეობა ციფრებით, რომლებიც შეგიძლიათ გამოიტანოთ.", bullets: ["შემოსავალი და შეკვეთები პერიოდის მიხედვით", "კლიენტებისა და მთარგმნელების მიხედვით", "ექსპორტი Excel-ში"] },
  },
  users: {
    en: { benefit: "Invite your team and decide what each person can do.", bullets: ["Invite colleagues by email", "Roles and permissions", "Remove access at any time"] },
    ka: { benefit: "მოიწვიეთ გუნდი და განსაზღვრეთ, ვის რა შეუძლია.", bullets: ["კოლეგების მოწვევა ელფოსტით", "როლები და უფლებები", "წვდომის ნებისმიერ დროს მოხსნა"] },
  },
};

const NAMES: Record<Lang, Record<Tier, string>> = {
  en: { free: "Free", starter20: "Starter 20", starter50: "Starter 50", freelancer: "Freelancer", bureau: "Bureau" },
  ka: { free: "უფასო", starter20: "სტარტერი 20", starter50: "სტარტერი 50", freelancer: "ფრილანსერი", bureau: "ბიურო" },
};

const TEXT = {
  en: {
    title: (feature: string, plan: string) => `${feature} is a ${plan} feature`,
    price: (p: number) => `${p} GEL / month`,
    yourPlan: (plan: string) => `Your plan: ${plan}`,
    unlocks: (plan: string) => `With ${plan} you get:`,
    upgrade: (plan: string) => `Upgrade to ${plan}`,
    compare: "Compare plans",
    close: "Close",
  },
  ka: {
    title: (feature: string, plan: string) => `„${feature}“ ${plan}-ის ფუნქციაა`,
    price: (p: number) => `${p} ლარი / თვე`,
    yourPlan: (plan: string) => `თქვენი პაკეტი: ${plan}`,
    unlocks: (plan: string) => `${plan}-ში მიიღებთ:`,
    upgrade: (plan: string) => `გადადით პაკეტზე: ${plan}`,
    compare: "პაკეტების შედარება",
    close: "დახურვა",
  },
} as const;

interface Props {
  /** The locked module: its address ("clients"), name, icon and colour class. Null: closed. */
  item: { href: string; label: string; requires?: Tier; Icon: LucideIcon; inkClass: string } | null;
  current: Tier;
  salesEmail: string;
  onClose: () => void;
}

/**
 * Shown where a module above the person's plan was clicked: what it is, which
 * plan has it, what that plan costs and unlocks. Never leaves the page; the
 * plan is changed by writing to sales until subscriptions are live.
 */
export default function LockedFeatureDialog({ item, current, salesEmail, onClose }: Props) {
  const locale = useLocale();
  const tA = useTranslations("A11y");
  const lang: Lang = locale === "en" ? "en" : "ka";
  const text = TEXT[lang];
  const required = item?.requires ?? "freelancer";
  const copy = item && item.href in FEATURE_COPY ? FEATURE_COPY[item.href as Feature][lang] : null;
  const planName = NAMES[lang][required];
  const price = TIER_PRICE_GEL[required];

  return (
    <DialogPrimitive.Root open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 shadow-float-2 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border p-7 duration-200">
          <DialogPrimitive.Close
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring absolute top-4 right-4 flex size-8 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label={tA("close")}
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>

          {item && (
            <>
              <div className="relative mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted" aria-hidden>
                <item.Icon className={`size-7 ${item.inkClass}`} />
                <span className="bg-suliko-default-color absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full text-white ring-2 ring-background">
                  <Lock className="size-3.5" />
                </span>
              </div>

              <DialogPrimitive.Title className="pr-8 text-xl font-semibold leading-snug">
                {text.title(item.label, planName)}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {copy?.benefit ?? ""}
              </DialogPrimitive.Description>

              {copy && (
                <div className="mt-5">
                  <p className="text-sm font-medium">{text.unlocks(planName)}</p>
                  <ul className="mt-2 space-y-2 text-sm">
                    {copy.bullets.map((line) => (
                      <li key={line} className="flex gap-2.5">
                        <Check className="text-suliko-default-color mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="bg-muted/60 mt-6 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm">
                <span className="font-semibold tabular-nums">{price === null ? "0" : text.price(price)}</span>
                <span className="text-muted-foreground">{text.yourPlan(NAMES[lang][current])}</span>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <a
                  href={`mailto:${salesEmail}?subject=${encodeURIComponent(`Suliko: ${NAMES.en[required]}`)}`}
                  className="bg-suliko-default-color hover:bg-suliko-default-hover-color inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white transition-colors"
                >
                  {text.upgrade(planName)}
                </a>
                <Link
                  href="/plans"
                  onClick={onClose}
                  className="text-foreground hover:bg-muted inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-medium transition-colors"
                >
                  {text.compare}
                </Link>
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
