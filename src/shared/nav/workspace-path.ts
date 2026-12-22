import { MOVED_MODULES, moduleOfClean } from "@office/i18n/office-path";

/**
 * Which addresses belong to the signed-in workspace: Office's modules and the
 * screens of Translate that share the one shell with them.
 *
 * A page load of an Office screen gets the strict security policy and no
 * advertising or session-recording scripts (office-zone.ts,
 * app/[locale]/layout.tsx); a page load of one of Translate's is tracked like
 * the rest of the site. Both belong to the document, not to the page in it. So
 * the first move into Office is a full page load (WorkspaceGuard), and after it
 * moving inside the workspace is not.
 */

/** Folders of app/[locale]/(main) that are Translate's. The admin console is not one: it loads on its own. */
const TRANSLATE_SEGMENTS: readonly string[] = [
  "assignments", "chat", "document", "excel", "feedback", "help", "history", "library", "passport",
  "payments", "plans", "powerpoint", "price", "profile", "projects", "templates", "text", "translations",
];

function afterLocale(pathname: string): string | null {
  const match = /^\/(?:ka|en)\/(.+)$/.exec(pathname);
  return match ? match[1] : null;
}

/** An Office screen's clean address: /ka/clients/2, /ka/orders, /ka/admin/workspaces. */
export function isOfficeScreen(pathname: string): boolean {
  const path = afterLocale(pathname);
  if (path === null) return false;
  if (moduleOfClean(path)) return true;
  const segment = path.split("/")[0];
  // "translations" and "admin" are Translate's addresses; Office's are the clean names above.
  if (segment === "translations" || segment === "admin") return false;
  return (MOVED_MODULES as readonly string[]).includes(segment);
}

/** One of Translate's screens inside the shell. */
function isTranslateScreen(pathname: string): boolean {
  const segment = afterLocale(pathname)?.split("/")[0];
  return segment !== undefined && !isOfficeScreen(pathname) && TRANSLATE_SEGMENTS.includes(segment);
}

export function isWorkspacePath(pathname: string): boolean {
  return isOfficeScreen(pathname) || isTranslateScreen(pathname);
}
