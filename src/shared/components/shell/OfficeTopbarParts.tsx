"use client";

import { useEffect, useState, type ReactNode } from "react";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import { RotateCcw, Search, Sparkles } from "lucide-react";

import { useTips } from "@office/features/onboarding-tips/tips-context";
import { OrganisationSwitcher } from "@office/shared/components/shell/organisation-switcher";
import { QuickSearch } from "@office/shared/components/shell/quick-search";
import { Toaster } from "@office/shared/components/ui/sonner";
import { planAllows } from "@office/shared/auth/plans";
import type { OfficeContext } from "@/shared/nav/officeNav";
import { officeHref } from "@/shared/nav/workspace";
import { useWorkspaceHalf } from "@/shared/nav/WorkspaceLink";
import { OfficeScreenBell } from "@/features/notifications/components/OfficeScreenBell";

/**
 * Office's pieces of the one top bar, for someone signed in to Office: the
 * organisation switcher on the left, search and notifications on the right.
 * They are Office's own components, so they get Office's messages here.
 */
function OfficeIntl({ office, children }: { office: OfficeContext; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={office.locale} messages={office.messages} timeZone={office.timeZone}>
      {children}
    </NextIntlClientProvider>
  );
}

export function OfficeSwitcherSlot({ office }: { office: OfficeContext }) {
  return (
    <OfficeIntl office={office}>
      <OrganisationSwitcher
        organizations={office.organizations}
        personal={office.personal}
        currentSlug={office.tenantSlug}
        currentName={office.tenantName}
      />
    </OfficeIntl>
  );
}

const BAR_BUTTON =
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md text-white transition-colors hover:bg-white/15";

export function OfficeActionsSlot({ office }: { office: OfficeContext }) {
  const [open, setOpen] = useState(false);
  const half = useWorkspaceHalf();

  // Ctrl+K / Cmd+K, as on Office's screens.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchLabel = office.locale === "ka" ? "ძებნა" : "Search";

  return (
    <OfficeIntl office={office}>
      {/* A wide box on desktop, where it shows the shortcut; just the icon on a phone. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={searchLabel}
        className={`${BAR_BUTTON} h-9 gap-2 px-2.5 text-sm pointer-coarse:h-11 md:mr-1 md:w-56 md:justify-start md:bg-white/10`}
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden flex-1 text-left text-white/80 md:inline">{searchLabel}...</span>
        <kbd className="hidden rounded border border-white/30 px-1.5 text-xs text-white/80 md:inline">Ctrl K</kbd>
      </button>

      <TourButton />

      {/* The one bell: Translate's feed and, on a plan with notifications, Office's. */}
      <OfficeScreenBell
        texts={{ locale: office.notificationsLocale, messages: office.notificationsMessages }}
        office={planAllows(office.plan, "notifications") ? { unread: office.unread, href: officeHref(office.locale, "notifications") } : undefined}
      />

      <QuickSearch
        open={open}
        onOpenChange={setOpen}
        permissions={office.permissions}
        plan={office.plan}
        scope={office.tenantSlug}
        translate={office.searchTexts}
      />
      {/* The switcher reports through Office's toasts. Office's own screens
          have them in their root layout: twice would show each toast twice. */}
      {half === "translate" && <Toaster richColors closeButton position="top-center" />}
    </OfficeIntl>
  );
}

/** Office's first-run tour, while there are tips left to see. Only its own screens have tips. */
function TourButton() {
  const t = useTranslations("tips");
  const tips = useTips();
  if (!tips.enabled || tips.unseen === 0 || tips.tourRunning) return null;
  return (
    <button type="button" onClick={tips.startTour} className={`${BAR_BUTTON} h-9 gap-1.5 px-2.5 text-sm font-medium max-lg:hidden`}>
      <Sparkles className="size-4" aria-hidden />
      {t("startTour")}
    </button>
  );
}

/** The tour and "replay tips" in the user menu. */
export function OfficeTipsMenuItems({ office, className, onSelect }: { office: OfficeContext; className: string; onSelect: () => void }) {
  return (
    <OfficeIntl office={office}>
      <TipsMenuItems className={className} onSelect={onSelect} />
    </OfficeIntl>
  );
}

function TipsMenuItems({ className, onSelect }: { className: string; onSelect: () => void }) {
  const t = useTranslations("tips");
  const tips = useTips();
  if (!tips.enabled) return null;
  const run = (action: () => void) => () => {
    onSelect();
    action();
  };
  return (
    <>
      <button type="button" onClick={run(tips.startTour)} className={className}>
        <Sparkles className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate">{t("startTour")}</span>
      </button>
      {tips.anySeen && (
        <button type="button" onClick={run(tips.replay)} className={className}>
          <RotateCcw className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">{t("replay")}</span>
        </button>
      )}
    </>
  );
}
