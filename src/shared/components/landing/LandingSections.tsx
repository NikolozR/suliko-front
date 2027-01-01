/* eslint-disable @next/next/no-img-element -- static images from /public at fixed sizes; next/image adds nothing here */
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TIER_PRICE_GEL } from "@/shared/entitlements";
import { BOOK_DEMO_URL } from "@/shared/constants/booking";
import {
  COMPANY_ADDRESS_EN,
  COMPANY_ADDRESS_KA,
  COMPANY_EMAIL,
  COMPANY_ID,
  COMPANY_NAME_EN,
  COMPANY_NAME_KA,
  COMPANY_PHONE,
  COMPANY_PHONE_DISPLAY,
} from "@/shared/constants/company";
import CopyrightNotice from "../CopyrightNotice";
import LandingCompare from "./LandingCompare";
import LandingApiCode from "./LandingApiCode";
import LandingCountUp from "./LandingCountUp";
import LandingDrop from "./LandingDrop";

const A = "/landing";

function Loop({ name, alt = "" }: { name: string; alt?: string }) {
  return (
    <video className="lv" muted loop playsInline preload="none" poster={`${A}/${name}.jpg`} aria-label={alt || undefined}>
      <source src={`${A}/${name}.webm`} type="video/webm" />
      <source src={`${A}/${name}.mp4`} type="video/mp4" />
    </video>
  );
}

/* ---------------- customer logos ---------------- */

// Placeholder set until the full company list arrives.
const LOGOS = [
  ["mono-translation-house.png", "Translation House"],
  ["mono-iuristi.png", "Iuristi.ge"],
  ["mono-nebula.png", "Nebula AI Hub"],
  ["mono-api24.png", "API24"],
] as const;

export function LandingLogos() {
  const t = useTranslations("Landing.logos");
  const row = (copy: number) =>
    LOGOS.map(([src, name]) => (
      <span className="it" key={`${copy}-${name}`} aria-hidden={copy > 0 || undefined}>
        <img src={`${A}/${src}`} alt="" width={34} height={34} />
        {name}
      </span>
    ));
  return (
    <section className="logos" aria-label={t("label")}>
      <p>{t("line")}</p>
      <div className="mq">
        <div className="tr">{[0, 1, 2, 3].map(row)}</div>
      </div>
    </section>
  );
}

/* ---------------- same design ---------------- */

export function LandingSameDesign() {
  const t = useTranslations("Landing.same");
  return (
    <section className="band" id="same">
      <div className="wrap">
        <div className="head2">
          <h2 className="two">
            <span>{t("t1")}</span> <span>{t("t2")}</span>
          </h2>
          <p className="lead">{t("body")}</p>
        </div>
        <LandingCompare />
        <div className="caps cmpw">
          {(["1", "2", "3"] as const).map((n) => (
            <div key={n}>
              <b>{t(`c${n}`)}</b>
              <span>{t(`p${n}`)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- one document, step by step ---------------- */

const STEPS = [
  { n: "1", time: "0:00", clip: "read" },
  { n: "2", time: "0:40", clip: "translate" },
  { n: "3", time: "0:40–15:00", clip: "format", hi: true },
  { n: "4", time: "15:10", clip: "export" },
] as const;

export function LandingRun() {
  const t = useTranslations("Landing.run");
  return (
    <section className="band run" id="run">
      <div className="wrap">
        <div className="head2">
          <h2>{t("title")}</h2>
          <p className="lead">{t("lead")}</p>
        </div>
        <div className="tl">
          {STEPS.map((s) => (
            <div key={s.n} className={`s rv${"hi" in s ? " hi" : ""}`}>
              <span className="tm">{s.time}</span>
              <div className="vt">
                <Loop name={s.clip} />
              </div>
              <h3>{t(`s${s.n}t`)}</h3>
              <p>{t(`s${s.n}`)}</p>
            </div>
          ))}
        </div>
        <div className="runfoot">
          <p className="big">{t("big")}</p>
          <Link className="btn p" href="/document">
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------------- features ---------------- */

const LANGS = [
  ["ქართული", true],
  ["English", true],
  ["Français", false],
  ["Türkçe", false],
  ["Polski", false],
  ["Українська", false],
  ["العربية", false],
] as const;

export function LandingFeatures() {
  const t = useTranslations("Landing.features");
  return (
    <section className="band" id="features">
      <div className="wrap">
        <div className="head2 full">
          <h2>{t("title")}</h2>
        </div>
        <div className="fgrid">
          <article className="fc w4 photo rv">
            <img src={`${A}/glasses.jpg`} alt={t("copilotAlt")} width={1440} height={632} loading="lazy" />
            <div className="body">
              <h3>{t("copilotTitle")}</h3>
              <p>{t("copilot")}</p>
              <div className="ed" lang="und">
                <div className="row hdr">
                  <div>{t("colFrom")}</div>
                  <div>{t("colTo")}</div>
                </div>
                <div className="row">
                  <div lang="ka">გადახდა ხორციელდება 10 სამუშაო დღის განმავლობაში.</div>
                  <div lang="en">Payment is due within 10 business days.</div>
                </div>
                <div className="row">
                  <div className="cur" lang="ka">ხელშეკრულება ძალაში შედის ხელმოწერისთანავე.</div>
                  <div className="cur" lang="en">
                    The contract enters into force upon signature.
                    <div className="sugg">
                      <span className="chip">Tab ↹ {t("accept")}</span>
                      <span className="chip k">takes effect upon signing</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
          <article className="fc w2 blue rv">
            <h3>{t("langsTitle")}</h3>
            <p>{t("langs")}</p>
            <div className="langs">
              {LANGS.map(([l, on]) => (
                <span key={l} className={on ? "on" : undefined}>
                  {l}
                </span>
              ))}
            </div>
            <div className="big50">50+</div>
          </article>
          <article className="fc w3 clip rv">
            <div className="body">
              <h3>{t("formatTitle")}</h3>
              <p>{t("format")}</p>
            </div>
            <div className="vt">
              <img src={`${A}/format.jpg`} alt={t("formatAlt")} width={960} height={421} loading="lazy" />
            </div>
          </article>
          <article className="fc w3 office rv">
            <h3>{t("officeTitle")}</h3>
            <p>{t("office")}</p>
            <div className="shot">
              <img src={`${A}/orders.jpg`} alt={t("officeAlt")} width={1440} height={632} loading="lazy" />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ---------------- privacy ---------------- */

const ICONS = [
  <svg key="1" className="ic" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="8" y="17" width="24" height="17" rx="3" />
    <path d="M13 17v-4a7 7 0 0 1 14 0v4" />
    <path d="M20 24v4" />
  </svg>,
  <svg key="2" className="ic" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="20" cy="21" r="13" />
    <path d="M20 13v8l5 4" />
  </svg>,
  <svg key="3" className="ic" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="9" y="7" width="22" height="27" rx="2" />
    <path d="M14 14h12M14 20h12M14 26h7" />
    <path d="M6 36L34 6" />
  </svg>,
  <svg key="4" className="ic" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="5" y="10" width="30" height="20" rx="3" />
    <path d="M5 16h30M10 25h6" />
  </svg>,
];

export function LandingPrivacy() {
  const t = useTranslations("Landing.privacy");
  return (
    <section className="band priv" id="privacy">
      <div className="wrap">
        <div className="head2">
          <h2>{t("title")}</h2>
          <p className="lead">{t("lead")}</p>
        </div>
        <div className="grid4">
          {(["1", "2", "3", "4"] as const).map((n, i) => (
            <div className="it rv" key={n}>
              {ICONS[i]}
              <h3>{t(`t${n}`)}</h3>
              <p>{t(`p${n}`)}</p>
              <span className="std">{t(`s${n}`)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- API ---------------- */

export function LandingApi() {
  const t = useTranslations("Landing.dev");
  return (
    <section className="band api" id="dev">
      <div className="wrap grid">
        <div>
          <h2>{t("title")}</h2>
          <p className="lead">{t("body")}</p>
          <div className="ph2 rv">
            <img src={`${A}/hands.jpg`} alt="" width={1440} height={632} loading="lazy" />
          </div>
        </div>
        <LandingApiCode />
      </div>
    </section>
  );
}

/* ---------------- pricing ---------------- */

/**
 * Prices come from shared/entitlements so they cannot drift from checkout.
 * Page allowances per the backend PlanSeeder (starter 100, professional 300);
 * Freelancer's is 500.
 */
const PLANS = [
  { key: "starter", tier: "starter20", pages: 100 },
  { key: "professional", tier: "starter50", pages: 300, pop: true },
  { key: "freelancer", tier: "freelancer", pages: 500 },
] as const;

export function LandingPricing() {
  const t = useTranslations("Landing.pricing");
  return (
    <LandingCountUp className="band" id="pricing">
      <div className="wrap">
        <div className="gift rv">
          <div className="row">
            <span className="n10 cu" data-to="10">
              10
            </span>
            <div>
              <h3>{t("giftTitle")}</h3>
              <p>{t("giftBody")}</p>
            </div>
          </div>
          <div className="r">
            <Link className="btn p" href="/document">
              {t("giftCta")}
            </Link>
          </div>
        </div>
        <div className="head2" style={{ margin: "56px 0 0" }}>
          <h2>{t("title")}</h2>
        </div>
        <div className="plans">
          {PLANS.map((p) => {
            const price = TIER_PRICE_GEL[p.tier] ?? 0;
            const pop = "pop" in p && p.pop;
            return (
              <article key={p.key} className={`plan${pop ? " pop" : ""}`}>
                {pop && <span className="badge">{t("popular")}</span>}
                <h3>{t(`plans.${p.key}.name`)}</h3>
                <p className="d">{t(`plans.${p.key}.desc`)}</p>
                <div className="price">
                  <span className="cu" data-to={price}>
                    {price}
                  </span>
                  <span className="gel">₾</span> <small>{t("perMonth")}</small>
                </div>
                <div className="pg">
                  {p.pages ? (
                    <>
                      <b className="cu" data-to={p.pages}>
                        {p.pages}
                      </b>{" "}
                      {t("pagesMonth")}
                      <span className="pp">
                        {(price / p.pages).toFixed(2)} {t("perPage")}
                      </span>
                    </>
                  ) : (
                    <span>{t("pagesOnRequest")}</span>
                  )}
                </div>
                <ul>
                  {(t.raw(`plans.${p.key}.features`) as string[]).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link className={`btn ${pop ? "p" : "o"}`} href="/price">
                  {t(`plans.${p.key}.cta`)}
                </Link>
              </article>
            );
          })}
        </div>
        <div className="team rv">
          <img src={`${A}/office.jpg`} alt="" width={1440} height={632} loading="lazy" />
          <div className="tb2">
            <b>
              {t("bureauName")} ·{" "}
              <span className="cu" data-to={TIER_PRICE_GEL.bureau ?? 0}>
                {TIER_PRICE_GEL.bureau}
              </span>{" "}
              ₾ {t("perMonth")}
            </b>
            <p>{t("bureau")}</p>
            <p className="all">{t("bureauAll")}</p>
            <Link className="btn o" href="/feedback">
              {t("talk")}
            </Link>
          </div>
        </div>
      </div>
    </LandingCountUp>
  );
}

/* ---------------- FAQ ---------------- */

export function LandingFaq() {
  const t = useTranslations("Landing.faq");
  const locale = useLocale();
  const items = t.raw("items") as [string, string][];
  return (
    <section className="band faq" id="faq">
      <div className="wrap grid">
        <div>
          <h2>{t("title")}</h2>
          <p className="lead">{t("sub")}</p>
          <figure className="shot rv">
            <img src={`${A}/appui-${locale === "ka" ? "ka" : "en"}.jpg`} alt={t("shotAlt")} width={1800} height={1000} loading="lazy" />
          </figure>
          <p className="cap">{t("cap")}</p>
        </div>
        <div>
          {items.map(([q, a], i) => (
            <details key={q} open={i === 2}>
              <summary>
                {q}
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- closing ---------------- */

export function LandingClose() {
  const t = useTranslations("Landing.close");
  return (
    <section className="band close" id="close">
      <Loop name="airport" />
      <div className="wrap">
        <div>
          <h2>{t("title")}</h2>
          <p className="lead">{t("body")}</p>
          <p className="alt">
            {t("alt")}{" "}
            <a href={BOOK_DEMO_URL} target="_blank" rel="noopener noreferrer">
              {t("demo")}
            </a>
          </p>
        </div>
        <LandingDrop />
      </div>
    </section>
  );
}

/* ---------------- footer ---------------- */

function FacebookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}
function LinkedinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

const COLUMNS = [
  { key: "product", links: [["translate", "/document"], ["developers", "/developers"], ["pricing", "/price"]] },
  { key: "company", links: [["about", "/about"], ["blog", "/blog"]] },
  { key: "support", links: [["help", "/help"], ["contact", "/feedback"]] },
  { key: "legal", links: [["privacy", "/privacy"], ["terms", "/terms"], ["refund", "/refund-policy"]] },
] as const;

export function LandingFooter() {
  const t = useTranslations("Landing.footer");
  const ka = useLocale() === "ka";
  return (
    <footer className="band ft">
      <div className="wrap">
        <div className="ftg">
          <div>
            <span className="brand">
              <img className="lg-l" src="/Suliko_logo_black.svg" alt="Suliko" width={112} height={28} />
              <img className="lg-d" src="/Suliko_logo_white.svg" alt="Suliko" width={112} height={28} />
            </span>
            <p className="tl2">{t("tagline")}</p>
            <div className="social">
              <a href="https://www.facebook.com/profile.php?id=61564358761003" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <FacebookIcon />
              </a>
              <a href="https://www.linkedin.com/company/suliko-ai/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                <LinkedinIcon />
              </a>
            </div>
          </div>
          {COLUMNS.map((c) => (
            <div key={c.key}>
              <h4>{t(c.key)}</h4>
              <ul>
                {c.links.map(([k, href]) => (
                  <li key={k}>
                    <Link href={href}>{t(k)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {/* Card processors require the registered company, its ID and address readable on the site. */}
        <dl className="co" aria-label={t("details")}>
          <div>
            <dt>{t("coName")}</dt>
            <dd>
              {ka ? (
                COMPANY_NAME_KA
              ) : (
                <>
                  {COMPANY_NAME_EN}
                  <small>{COMPANY_NAME_KA}</small>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>{t("coId")}</dt>
            <dd>{COMPANY_ID}</dd>
          </div>
          <div className="wide">
            <dt>{t("coAddr")}</dt>
            <dd>{ka ? COMPANY_ADDRESS_KA : COMPANY_ADDRESS_EN}</dd>
          </div>
          <div>
            <dt>{t("coMail")}</dt>
            <dd>
              <a href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a>
            </dd>
          </div>
          <div>
            <dt>{t("coPhone")}</dt>
            <dd>
              <a href={`tel:${COMPANY_PHONE}`}>{COMPANY_PHONE_DISPLAY}</a>
            </dd>
          </div>
        </dl>
        <div className="fb">
          <span><CopyrightNotice namespace="Landing.footer" /></span>
          <span>{ka ? "suliko.ge" : "suliko.ai"}</span>
        </div>
      </div>
    </footer>
  );
}
