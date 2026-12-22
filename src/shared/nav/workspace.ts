import { officePath } from "@office/i18n/office-path";

/**
 * Names and addresses the one shell needs on both halves of the workspace:
 * Translate's screens and Office's. The sidebar itself is
 * shared/components/Sidebar.tsx; its Office modules come from Office's own
 * NAVIGATION (office/shared/config/navigation.ts), and its links go through
 * WorkspaceLink.tsx.
 */

export type WorkspaceLocale = "ka" | "en" | "pl" | "hy";

type Labels = Record<WorkspaceLocale, string>;

export const WORKSPACE_SECTIONS: Record<"translate" | "office", Labels> = {
  translate: { ka: "თარგმნა", en: "Translate", pl: "Tłumaczenie", hy: "Թարգմանություն" },
  office: { ka: "ოფისი", en: "Office", pl: "Biuro", hy: "Գրասենյակ" },
};

export function workspaceLocale(locale: string): WorkspaceLocale {
  return locale === "en" || locale === "pl" || locale === "hy" ? locale : "ka";
}

/** Office has Georgian, English and Armenian. */
export function officeLocaleOf(locale: string): "ka" | "en" | "hy" {
  return locale === "en" || locale === "hy" ? locale : "ka";
}

/**
 * An Office module's address on suliko.ge: `clients` -> `/ka/clients` once it has
 * moved here, `/app/ka/clients` while the Office deployment answers it.
 * (app.suliko.ge's copy of this file keeps the /app form: it has no moved list.)
 */
export function officeHref(locale: string, module: string): string {
  return officePath(`/${module}`, officeLocaleOf(locale));
}
