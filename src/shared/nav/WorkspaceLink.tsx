"use client";

import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { usePathname } from "next/navigation";

import { Link as TranslateLink } from "@/i18n/navigation";
import { Link as OfficeLink } from "@office/i18n/navigation";

import { isOfficeScreen } from "./workspace-path";

/** The two halves of the workspace: they share one layout and differ in how addresses are written. */
export type WorkspaceHalf = "translate" | "office";

/** The half whose screen is showing. */
export function useWorkspaceHalf(): WorkspaceHalf {
  return isOfficeScreen(usePathname() ?? "") ? "office" : "translate";
}

type Props = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  /** The half the address belongs to. */
  half: WorkspaceHalf;
  /** Without the language: "/history" in Translate, "clients" in Office. */
  href: string;
};

/**
 * Every link of the one shell. It navigates in place, from one half to the
 * other too; WorkspaceGuard turns the few that need it into page loads.
 */
export const WorkspaceLink = forwardRef<HTMLAnchorElement, Props>(function WorkspaceLink({ half, href, ...props }, ref) {
  return half === "office" ? (
    <OfficeLink ref={ref} href={`/${href}`} {...props} />
  ) : (
    <TranslateLink ref={ref} href={href} {...props} />
  );
});
