"use client";

import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { useLocale } from "next-intl";

import { Link as TranslateLink } from "@/i18n/navigation";
import { Link as OfficeLink } from "@office/i18n/navigation";

import { officeHref } from "./workspace";

/** The two halves of the workspace, which are still two root layouts. */
export type WorkspaceHalf = "translate" | "office";

const HalfContext = createContext<WorkspaceHalf>("translate");

/** Set by Office's shell. Without it a screen is Translate's. */
export function WorkspaceHalfProvider({ half, children }: { half: WorkspaceHalf; children: ReactNode }) {
  return <HalfContext.Provider value={half}>{children}</HalfContext.Provider>;
}

/** The half whose screen is showing. */
export const useWorkspaceHalf = () => useContext(HalfContext);

type Props = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  /** The half the address belongs to. */
  half: WorkspaceHalf;
  /** Without the language: "/history" in Translate, "clients" in Office. */
  href: string;
};

/**
 * Every link of the one shell. Within a half it navigates in place; from one
 * half to the other it is a plain link, a full page load, because the two are
 * different root layouts. Once they share one, only this file changes.
 */
export const WorkspaceLink = forwardRef<HTMLAnchorElement, Props>(function WorkspaceLink({ half, href, ...props }, ref) {
  const current = useWorkspaceHalf();
  const locale = useLocale();
  if (half === "office") {
    return current === "office" ? (
      <OfficeLink ref={ref} href={`/${href}`} {...props} />
    ) : (
      <a ref={ref} href={officeHref(locale, href)} {...props} />
    );
  }
  return current === "translate" ? (
    <TranslateLink ref={ref} href={href} {...props} />
  ) : (
    <a ref={ref} href={`/${locale}${href}`} {...props} />
  );
});
