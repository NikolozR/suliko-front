"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { isAdminPath } from "@/shared/nav/admin-path";
import { applySidebarWidth } from "@/shared/nav/sidebar-width";
import { useSidebarStore } from "@/shared/store/sidebarStore";

/** Keeps the page's left margin in step with the sidebar. The admin console has no sidebar. */
export function useSidebarWidth(): void {
  const isCollapsed = useSidebarStore((state) => state.isCollapsed);
  const admin = isAdminPath(usePathname());
  useEffect(() => applySidebarWidth(isCollapsed, admin), [isCollapsed, admin]);
}
