"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/utils";
import { WorkspaceLink } from "@/shared/nav/WorkspaceLink";
import type { ShellUsage } from "@office/shared/components/shell/usage-banner";

/**
 * This month's Office orders against the package, under the page balance: the
 * figure and a bar, brand blue, amber from 80 percent, red when all are used.
 * It opens Plans.
 */
export function SidebarOrdersMeter({ usage, collapsed }: { usage: ShellUsage; collapsed: boolean }) {
  const t = useTranslations("Sidebar");
  const figure = `${usage.orders} / ${usage.included}`;
  const percent = usage.included > 0 ? Math.min(100, Math.max(usage.orders > 0 ? 3 : 0, (usage.orders / usage.included) * 100)) : 0;

  return (
    <WorkspaceLink
      half="office"
      href="billing"
      title={`${t("ordersThisMonth")}: ${figure}`}
      className={cn(
        "sidebar-item flex flex-col gap-1.5 rounded-md px-3 py-2 text-xs transition-colors",
        collapsed && "min-h-8 items-center justify-center px-0",
      )}
    >
      <span className={collapsed ? "sr-only" : "flex items-baseline justify-between gap-2"}>
        <span className="text-muted-foreground truncate">{t("ordersThisMonth")}</span>
        <span className="font-medium tabular-nums">{figure}</span>
      </span>
      {usage.included > 0 && (
        <span aria-hidden className={cn("bg-border block h-1 overflow-hidden rounded-full", collapsed ? "w-8" : "w-full")}>
          <span
            className={cn(
              "block h-full rounded-full",
              usage.level === "ok" && "bg-suliko-default-color",
              usage.level === "near" && "bg-amber-500",
              usage.level === "limit" && "bg-destructive",
            )}
            style={{ width: `${percent}%` }}
          />
        </span>
      )}
    </WorkspaceLink>
  );
}
