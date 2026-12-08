import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import CompanyLegalInfo from "@/shared/components/CompanyLegalInfo";
import { COMPANY_ADDRESS_EN, COMPANY_ADDRESS_KA } from "@/shared/constants/company";
import { NOTARY_PHONE_DISPLAY } from "@/shared/constants/notary";
import { Mail, MapPin, Phone } from "lucide-react";

/* lucide-react 1.x no longer ships brand marks, so the two are drawn here. */
function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}
function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  { icon: FacebookIcon, href: "https://www.facebook.com/profile.php?id=61564358761003", label: "Facebook" },
  { icon: LinkedinIcon, href: "https://www.linkedin.com/company/suliko-ai/?viewAsMember=true", label: "LinkedIn" },
];

const COLUMNS = [
  {
    key: "product",
    links: [
      { key: "translate", href: "/document" },
      // Office is no longer named on the landing page.
      // { key: "office", href: "/office" },
      { key: "developers", href: "/developers" },
      { key: "pricing", href: "/price" },
    ],
  },
  {
    key: "company",
    links: [
      { key: "about", href: "/about" },
      { key: "blog", href: "/blog" },
    ],
  },
  {
    key: "support",
    links: [
      { key: "help", href: "/help" },
      { key: "contact", href: "/feedback" },
    ],
  },
  {
    key: "legal",
    links: [
      { key: "privacy", href: "/privacy" },
      { key: "terms", href: "/terms" },
      { key: "refund", href: "/refund-policy" },
    ],
  },
] as const;

export default function MerchantFooter() {
  const t = useTranslations("Merchant.footer");
  const tContact = useTranslations("LandingFooter");
  const locale = useLocale();

  return (
    <footer className="border-t border-border bg-white py-14">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <Image src="/Suliko_logo_black.svg" alt="Suliko" width={112} height={29} className="h-6 w-auto" />
            <p className="mt-4 text-[13.5px] leading-relaxed text-muted-foreground">
              {t("tagline")}
            </p>
            <div className="mt-4 flex gap-2">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
                >
                  <social.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.key}>
              <h4 className="text-[13px] font-semibold text-foreground">{t(col.key)}</h4>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.key}>
                    <Link href={l.href} className="text-[13.5px] text-muted-foreground hover:text-foreground">
                      {t(l.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>{t("copyright")}</span>
          {/* <span className="text-muted-foreground/70">{t("inOnePlace")}</span> (named Office) */}
        </div>

        {/* The registered company, its ID and address, and the ways to reach it: card
            processors require them readable on the site, in every language. */}
        <div className="mt-6 grid gap-6 text-[13px] text-muted-foreground sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <p className="text-[13px] font-semibold text-foreground">{tContact("contactUs")}</p>
            <a href={`mailto:${tContact("email")}`} className="flex items-center gap-2 hover:text-foreground">
              <Mail className="h-4 w-4 shrink-0" aria-hidden />
              {tContact("email")}
            </a>
            <span className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0" aria-hidden />
              <span className="whitespace-nowrap">{NOTARY_PHONE_DISPLAY}</span>
            </span>
            <span className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {locale === "ka" ? COMPANY_ADDRESS_KA : COMPANY_ADDRESS_EN}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <CompanyLegalInfo />
          </div>
        </div>
      </div>
    </footer>
  );
}
