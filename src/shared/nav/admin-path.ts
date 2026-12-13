/**
 * The admin console's own pages (/{locale}/admin..., and Office's under /app
 * before the clean address): they keep the top bar but not the workspace
 * sidebar or the phone bar, as the console has its own sections.
 */
export const ADMIN_PATH = /^(\/app)?\/[a-z]{2}\/admin(\/|$)/;

export const isAdminPath = (pathname: string | null | undefined) => ADMIN_PATH.test(pathname ?? "");
