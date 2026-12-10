"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

const NAV = [
  { href: "#same", key: "product" },
  { href: "#run", key: "how" },
  { href: "#dev", key: "developers" },
  { href: "#pricing", key: "pricing" },
  { href: "#faq", key: "faq" },
] as const;

const LANGS = [
  { code: "ka", label: "ქარ" },
  { code: "en", label: "EN" },
] as const;

/**
 * Transparent over the hero film with the white logo; once the hero has mostly
 * scrolled away it turns solid, with the black logo on light and the white one
 * on dark.
 */
export default function LandingHeader() {
  const t = useTranslations("Landing.nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const switchTo = (code: string) => {
    if (code !== locale) router.replace(pathname, { locale: code });
  };

  const langs = (
    <div className="lang" role="group" aria-label={t("language")}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" aria-pressed={locale === l.code} onClick={() => switchTo(l.code)} lang={l.code}>
          {l.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <header className={`hd${solid || open ? " solid" : ""}`}>
        <a className="brand" href="#top" aria-label="Suliko">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="w" src="/Suliko_logo_white.svg" alt="Suliko" width={112} height={26} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lg-l" src="/Suliko_logo_black.svg" alt="Suliko" width={112} height={26} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lg-d" src="/Suliko_logo_white.svg" alt="Suliko" width={112} height={26} />
        </a>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href}>
              {t(n.key)}
            </a>
          ))}
        </nav>
        <span className="sp" />
        {langs}
        <Link className="signin" href="/sign-in">
          {t("signIn")}
        </Link>
        <Link className="btn p cta" href="/document">
          {t("gift")}
        </Link>
        <button
          type="button"
          className="menu-b"
          aria-expanded={open}
          aria-controls="sl-menu"
          aria-label={open ? t("closeMenu") : t("openMenu")}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>
      {open && (
        <div className="menu" id="sl-menu">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)}>
              {t(n.key)}
            </a>
          ))}
          <div className="row">
            {langs}
            <Link className="signin" href="/sign-in">
              {t("signIn")}
            </Link>
            <Link className="btn p" href="/document">
              {t("gift")}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
