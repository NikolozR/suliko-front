"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isAdminPath } from "@/shared/nav/admin-path";

/**
 * The room an Office screen is drawn in. `data-office-page` switches on Office's
 * own element styles (app/office.css). The admin console brings its own margins.
 */
export function OfficePage({ children }: { children: ReactNode }) {
  const admin = isAdminPath(usePathname());
  return (
    <div
      data-office-page
      className={admin ? "print:p-0" : "mx-auto max-w-[1600px] px-4 py-6 md:px-6 print:max-w-none print:p-0"}
    >
      {children}
    </div>
  );
}
