"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

const subscribe = () => () => {};
const currentYear = () => new Date().getFullYear();
const buildYear = () => Number(process.env.NEXT_PUBLIC_BUILD_YEAR);

/**
 * Footer copyright line. Static pages carry the year of the build, and the
 * browser swaps in the current one, so no redeploy is needed on 1 January.
 */
export default function CopyrightNotice({
  namespace,
}: {
  namespace: "LandingFooter.bottom" | "Landing.footer";
}) {
  const t = useTranslations(namespace);
  const year = useSyncExternalStore(subscribe, currentYear, buildYear);

  return <>{t("copyright", { year: String(year) })}</>;
}
