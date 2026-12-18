'use client';

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Check, Minus, Plus } from "lucide-react";
import { useAuthStore } from "@/features/auth";
import { CouponRedeemCard } from "@/features/promoCodes";
import { useRouter } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/features/ui/components/ui/dialog";
import CompanyLegalInfo from "@/shared/components/CompanyLegalInfo";
import { COMPANY_EMAIL } from "@/shared/constants/company";
import { TIER_PRICE_GEL } from "@/shared/entitlements";
import { cn } from "@/shared/lib/utils";
import { PACKAGES, PAY_AS_YOU_GO_PER_PAGE, creditsForPages, isPlanKey } from "../packages";
import { createBogPayment } from "../services/paymentService";

/**
 * The plans as the landing page names them. Starter and Professional are bought here; no
 * checkout gives the Freelancer tier, so that one is asked for by mail.
 */
const PLANS = [
  { key: "starter", price: PACKAGES.starter.price, pages: PACKAGES.starter.pages },
  { key: "professional", price: PACKAGES.professional.price, pages: PACKAGES.professional.pages },
  { key: "freelancer", price: TIER_PRICE_GEL.freelancer!, pages: null },
] as const;

type Plan = (typeof PLANS)[number];

/** The plan the page recommends when a link did not name one. */
const RECOMMENDED = "professional";
const MAX_PAGES = 5000;

const clampPages = (value: string | null) => Math.min(MAX_PAGES, Math.max(1, Number(value) || 1));

const mailTo = (plan: string) => `mailto:${COMPANY_EMAIL}?subject=${encodeURIComponent(`Suliko: ${plan}`)}`;

const PRIMARY = "suliko-default-bg text-white hover:opacity-90";
const OUTLINE = "border border-border bg-transparent text-foreground hover:bg-muted";
const BUTTON = "cursor-pointer rounded-xl text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60";

/**
 * Everything on the pricing page under its heading, sized to fit one screen: three cards on a
 * wide screen; on a narrow one three rows to pick from, with one button for the picked plan.
 */
export function PricingGrid() {
  const t = useTranslations("Pricing");
  const tCoupon = useTranslations("Coupon");
  const token = useAuthStore((state) => state.token);
  const router = useRouter();
  // A link from the landing page names the plan the visitor picked there.
  const params = useSearchParams();
  const requested = params.get("plan");
  const highlighted = isPlanKey(requested) ? requested : RECOMMENDED;

  const [picked, setPicked] = useState<Plan["key"]>(highlighted === "starter" ? "starter" : RECOMMENDED);
  const [typed, setTyped] = useState(() => (params.get("pages") ? String(clampPages(params.get("pages"))) : "10"));
  const [paying, setPaying] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  // The token lives in the browser only, so the coupon link waits for it.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const amount = clampPages(typed);
  // What a document of that many pages costs: long documents cost more per page.
  const payTotal = creditsForPages(amount) * PAY_AS_YOU_GO_PER_PAGE;
  const cheaper = [PACKAGES.professional, PACKAGES.starter].find(
    (bundle) => payTotal >= bundle.price,
  );
  const picking = PLANS.find((plan) => plan.key === picked)!;

  /**
   * Sends the customer to Bank of Georgia's hosted page for the given amount.
   * Both domains bill through the same merchant, so there is no per-domain branch.
   */
  const startCheckout = async (price: number) => {
    if (!token) {
      toast.error(t("signInToPay"));
      router.push("/sign-in");
      return;
    }
    setPaying(true);
    try {
      const response = await createBogPayment(price);
      // Same tab: opening a window after an await gets caught by popup blockers.
      window.location.href = response.redirectUrl;
    } catch (error) {
      console.error("Payment failed:", error);
      toast.error(t("payAsYouGoModal.errors.purchaseFailed"));
      setPaying(false);
    }
  };

  const features = (plan: Plan, className: string) => (
    <ul className={cn("flex-col gap-1.5 text-[13px] text-muted-foreground", className)}>
      {(t.raw(`plans.${plan.key}.features`) as string[]).map((line) => (
        <li key={line} className="flex gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );

  const action = (plan: Plan, className: string) => {
    const style = cn(BUTTON, "h-11 shrink-0 items-center justify-center px-4", plan.key === highlighted ? PRIMARY : OUTLINE, className);
    return plan.pages === null ? (
      <a href={mailTo("Freelancer")} className={style}>
        {t("plans.freelancer.cta")}
      </a>
    ) : (
      <button type="button" disabled={paying} onClick={() => startCheckout(plan.price)} className={style}>
        {t(`plans.${plan.key}.cta`)}
      </button>
    );
  };

  return (
    <>
      <div className="grid gap-2 lg:mt-2 lg:grid-cols-3 lg:gap-4">
        {PLANS.map((plan) => (
          <section
            key={plan.key}
            className={cn(
              "relative grid grid-cols-[1fr_auto] items-center gap-x-3 rounded-2xl border-2 bg-card px-4 py-3 lg:flex lg:flex-col lg:items-stretch lg:p-5",
              picked === plan.key ? "border-suliko-default-color" : "border-border",
              plan.key === highlighted ? "lg:border-suliko-default-color" : "lg:border-border",
            )}
          >
            {plan.key === highlighted && (
              <span className="suliko-default-bg absolute -top-3 right-4 hidden rounded-full px-3 py-0.5 text-xs font-semibold text-white lg:block">
                {t("popular")}
              </span>
            )}
            <h2 className="col-start-1 text-base font-bold text-card-foreground lg:text-lg">
              {t(`plans.${plan.key}.name`)}
            </h2>
            <p className="hidden text-xs text-muted-foreground lg:block">{t(`plans.${plan.key}.description`)}</p>
            <p className="col-start-2 row-span-2 row-start-1 whitespace-nowrap text-2xl font-bold text-card-foreground lg:mt-3 lg:text-4xl">
              {plan.price} ₾ <span className="text-xs font-normal text-muted-foreground lg:text-sm">{t("perMonth")}</span>
            </p>
            <p className="col-start-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground lg:mt-2">
              {plan.pages === null ? (
                t("plans.freelancer.pages")
              ) : (
                <>
                  <span className="lg:text-base lg:font-semibold lg:text-foreground">
                    {t("pagesCount", { count: plan.pages })}
                  </span>
                  <span>{t("perPage", { price: (plan.price / plan.pages).toFixed(2) })}</span>
                </>
              )}
            </p>
            {features(plan, "my-3.5 hidden border-t border-border pt-3 lg:flex")}
            {action(plan, "mt-auto hidden lg:flex")}
            <button
              type="button"
              aria-label={t(`plans.${plan.key}.name`)}
              aria-pressed={picked === plan.key}
              onClick={() => setPicked(plan.key)}
              className="absolute inset-0 cursor-pointer rounded-2xl lg:hidden"
            />
          </section>
        ))}
      </div>

      <div className="flex flex-col gap-2 lg:hidden">
        {features(picking, "flex min-h-24 rounded-xl border border-border px-3.5 py-2.5")}
        {action(picking, "flex")}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <section
          className={cn(
            "flex flex-[2] flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-2.5 lg:px-5 lg:py-3",
            highlighted === "payAsYouGo" ? "border-2 border-suliko-default-color" : "border-border",
          )}
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-card-foreground">{t("byPage.title")}</h2>
            <p className="text-xs text-muted-foreground">{t("byPage.rate")}</p>
          </div>
          <div className="flex items-center rounded-xl border border-border">
            <button
              type="button"
              aria-label={t("byPage.less")}
              onClick={() => setTyped(String(Math.max(1, amount - 1)))}
              className="hidden h-10 w-10 cursor-pointer items-center justify-center sm:flex"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              aria-label={t("landing.payAsYouGoPagesLabel")}
              // Text with a numeric keypad, not type="number": a whole number of
              // pages needs no spinner, no "e", and no wheel that changes it.
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value.replace(/\D/g, "").slice(0, 4))}
              onBlur={() => setTyped(String(amount))}
              className="h-10 w-14 bg-transparent text-center text-sm font-semibold text-foreground"
            />
            <button
              type="button"
              aria-label={t("byPage.more")}
              onClick={() => setTyped(String(Math.min(MAX_PAGES, amount + 1)))}
              className="hidden h-10 w-10 cursor-pointer items-center justify-center sm:flex"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={paying}
            onClick={() => startCheckout(payTotal)}
            className={cn(BUTTON, OUTLINE, "h-10 min-w-28 px-4")}
          >
            {t("byPage.buy", { amount: payTotal })}
          </button>
          <p className="basis-full text-xs text-muted-foreground">{t("landing.longDocuments")}</p>
          {cheaper && (
            <p className="basis-full text-xs text-amber-600 dark:text-amber-400">
              {t("landing.cheaperHint", {
                plan: t(`plans.${cheaper === PACKAGES.professional ? "professional" : "starter"}.name`),
                pages: cheaper.pages,
                price: cheaper.price,
              })}
            </p>
          )}
        </section>
        <section className="hidden flex-1 items-center gap-3 rounded-2xl border border-border bg-card px-5 py-3 lg:flex">
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-card-foreground">Bureau</h2>
            <p className="text-xs text-muted-foreground">{t("bureau.body")}</p>
          </div>
          <a href={mailTo("Bureau")} className="whitespace-nowrap text-sm font-semibold text-accent-text hover:underline">
            {t("plans.freelancer.cta")} →
          </a>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-muted-foreground lg:justify-between lg:pr-16">
        {mounted && token && (
          <button type="button" onClick={() => setCouponOpen(true)} className="cursor-pointer text-accent-text hover:underline">
            {tCoupon("title")}
          </button>
        )}
        <a href={mailTo("Bureau")} className="text-accent-text hover:underline lg:hidden">
          {t("bureau.question")}
        </a>
        <span className="hidden lg:inline">
          {t("landing.languages")} · {t("landing.formats")}
        </span>
        <CompanyLegalInfo className="text-center" />
      </div>

      <Dialog open={couponOpen} onOpenChange={setCouponOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="sr-only">
            <DialogTitle>{tCoupon("title")}</DialogTitle>
          </DialogHeader>
          <CouponRedeemCard className="border-0 shadow-none" />
        </DialogContent>
      </Dialog>
    </>
  );
}
