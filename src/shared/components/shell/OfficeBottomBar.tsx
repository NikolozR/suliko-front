"use client";

import { Languages, Plus } from "lucide-react";
import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";

import { NAVIGATION } from "@office/shared/config/navigation";
import { HUE_CLASSES } from "@office/shared/lib/hues";
import { activeEntry } from "@/shared/nav/active";
import type { OfficeContext } from "@/shared/nav/officeNav";
import { WORKSPACE_SECTIONS, workspaceLocale } from "@/shared/nav/workspace";
import { WorkspaceLink } from "@/shared/nav/WorkspaceLink";
import { useSidebarStore } from "@/shared/store/sidebarStore";

const ITEMS = new Map(NAVIGATION.flatMap((section) => section.items).map((item) => [item.href, item]));

const ENTRY = "relative flex h-full flex-col items-center justify-center gap-0.5 rounded-lg text-[0.625rem] leading-tight transition-colors";

/** The current screen: a bar over it as well as the colour, so it is not told apart by colour alone. */
const ActiveMark = () => <span aria-hidden className="bg-suliko-default-color absolute top-0 h-0.5 w-8 rounded-full" />;

/**
 * The one phone bar for someone signed in to Office, on every screen:
 * Dashboard, Translate | New order | Orders, Clients. The rest is in the
 * drawer behind the top bar's button.
 */
export function OfficeBottomBar({ office }: { office: OfficeContext }) {
  const locale = useLocale();
  const active = activeEntry(usePathname());
  const onTranslate = active?.half === "translate" && active.href === "/text";
  const drawerOpen = useSidebarStore((state) => state.mobileOpen);
  const label = (href: string) => office.nav.find((entry) => entry.href === href && !entry.locked)?.label;
  const shell = (office.messages as { shell?: Record<string, string> }).shell ?? {};
  const canCreate = office.permissions.includes("orders.write");

  const officeEntry = (href: string) => {
    const item = ITEMS.get(href);
    const text = label(href);
    if (!item || !text) return null;
    const Icon = item.icon;
    const current = active?.half === "office" && active.href === href;
    return (
      <li key={href} className="min-w-0 flex-1 basis-0">
        <WorkspaceLink
          half="office"
          href={href}
          aria-current={current ? "page" : undefined}
          className={`${ENTRY} ${current ? "text-link font-semibold" : "text-muted-foreground"}`}
        >
          {current && <ActiveMark />}
          <Icon className={`size-5 ${current ? "" : HUE_CLASSES[item.hue].ink}`} aria-hidden />
          <span className="max-w-full truncate">{text}</span>
        </WorkspaceLink>
      </li>
    );
  };

  return (
    <nav
      aria-label={shell.quickNavigation}
      // Office's forms with a bar of their own hide this one (office/styles/globals.css).
      data-bottom-bar
      inert={drawerOpen}
      className="fixed inset-x-0 bottom-0 z-20 h-[var(--bottom-bar,4rem)] border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <ul className="mx-auto flex h-full max-w-lg p-1">
        {officeEntry("dashboard")}
        <li className="min-w-0 flex-1 basis-0">
          <WorkspaceLink
            half="translate"
            href="/text"
            aria-current={onTranslate ? "page" : undefined}
            className={`${ENTRY} ${onTranslate ? "text-link font-semibold" : "text-muted-foreground"}`}
          >
            {onTranslate && <ActiveMark />}
            <Languages className="text-suliko-default-color size-5" aria-hidden />
            <span className="max-w-full truncate">{WORKSPACE_SECTIONS.translate[workspaceLocale(locale)]}</span>
          </WorkspaceLink>
        </li>
        {canCreate && (
          <li className="flex flex-none items-center">
            <WorkspaceLink
              half="office"
              href="translations/new"
              aria-label={shell.newOrder}
              className="bg-suliko-default-color hover:bg-suliko-default-hover-color flex size-11 items-center justify-center rounded-full text-white shadow-md transition-colors"
            >
              <Plus className="size-5" aria-hidden />
            </WorkspaceLink>
          </li>
        )}
        {officeEntry("translations")}
        {officeEntry("clients")}
      </ul>
    </nav>
  );
}
