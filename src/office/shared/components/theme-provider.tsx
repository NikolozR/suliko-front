"use client";
// Moved from Suliko Office (app.suliko.ge), then changed here (one default theme).
// Owned by suliko-front: scripts/sync-office.mjs leaves it alone.

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Theme provider. `class` strategy puts `.dark` on <html>, which is what
 * globals.css keys off (`@custom-variant dark (&:is(.dark *))`).
 *
 * `disableTransitionOnChange` prevents every transition in the app firing at
 * once when the theme flips. The sidebar has its own belt-and-braces fix in
 * globals.css (`transition: none !important`) for the same reason.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      // The same default as Translate's (app/[locale]/layout.tsx): one product, one look.
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
