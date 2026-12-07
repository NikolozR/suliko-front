"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Menu, X, ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/shared/components/LanguageSwitcher";

const NAV = [
  { href: "#product", key: "product" },
  { href: "#how-it-works", key: "howItWorks" },
  // Office is no longer named on the landing page.
  // { href: "#office", key: "office" },
  { href: "#developers", key: "developers" },
  { href: "#pricing", key: "pricing" },
] as const;

/* The Georgian and Armenian labels are too long for one row below xl, so there the menu button
   stays longer. */
const WIDE = {
  default: { row: "lg:flex", hidden: "lg:hidden" },
  long: { row: "xl:flex", hidden: "xl:hidden" },
} as const;
const LONG_LABEL_LOCALES: readonly string[] = ["ka", "hy"];

/**
 * The front-door landing page's own header — a new, sharper design, kept apart
 * from `LandingHeader` so that one stays untouched on the product pages.
 */
export default function MerchantHeader() {
  const t = useTranslations("Merchant.nav");
  const wide = WIDE[LONG_LABEL_LOCALES.includes(useLocale()) ? "long" : "default"];
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? "border-b border-border bg-white/90 backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <a href="#top" className="flex shrink-0 items-center gap-2">
          <Image
            src={scrolled || open ? "/Suliko_logo_black.svg" : "/Suliko_logo_white.svg"}
            alt="Suliko"
            width={112}
            height={29}
            priority
            className="h-6 w-auto sm:h-7"
          />
        </a>

        <nav className={`hidden items-center gap-8 ${wide.row}`}>
          {NAV.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`text-[14.5px] font-medium transition-colors ${
                scrolled ? "text-muted-foreground hover:text-foreground" : "text-white/85 hover:text-white"
              }`}
            >
              {t(l.key)}
            </a>
          ))}
        </nav>

        <div className={`hidden items-center gap-5 ${wide.row}`}>
          <LanguageSwitcher />
          <Link
            href="/sign-in"
            className={`text-[14.5px] font-medium ${
              scrolled ? "text-muted-foreground hover:text-foreground" : "text-white/85 hover:text-white"
            }`}
          >
            {t("signIn")}
          </Link>
          <Link
            href="/document"
            className="inline-flex items-center gap-1.5 rounded-full bg-suliko-default-color px-4 py-2 text-[14.5px] font-semibold text-white transition hover:bg-suliko-default-hover-color"
          >
            {t("startFree")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          aria-label={open ? t("closeMenu") : t("openMenu")}
          onClick={() => setOpen((v) => !v)}
          className={`-mr-2 p-2 ${wide.hidden} ${scrolled || open ? "text-foreground" : "text-white"}`}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className={`border-t border-border bg-white px-5 pb-6 pt-2 ${wide.hidden}`}>
          <nav className="flex flex-col">
            {NAV.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-border py-3.5 text-[15px] font-medium text-foreground"
              >
                {t(l.key)}
              </a>
            ))}
          </nav>
          <div className="mt-4">
            <LanguageSwitcher />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Link href="/sign-in" className="text-[14.5px] font-medium text-muted-foreground">
              {t("signIn")}
            </Link>
            <Link
              href="/document"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-suliko-default-color px-4 py-2.5 text-[14.5px] font-semibold text-white"
            >
              {t("startFree")} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
