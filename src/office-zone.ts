import { NextRequest, NextResponse } from "next/server";

import { CLEAN_NAMES, enabledLocalModules, moduleOfClean, MOVED_MODULES, PUBLIC_MODULES } from "./office/i18n/office-path";
import { isTranslateScreen } from "./shared/nav/workspace-path";

/**
 * Suliko Office's addresses on this site. All of Office's code lives in this
 * app now (scripts/sync-office.mjs; the moved modules: office/i18n/office-path.ts):
 * its screens at clean addresses (/ka/clients, app/[locale]/(main)/(office)), its
 * server routes at /app/api. Old /app/{locale}/... addresses redirect.
 * Nothing is passed on to the former Office deployment any more.
 */

// "hy" switched off: Office is Georgian and English only (see middleware.ts).
// const OFFICE_LOCALES = ["ka", "en", "hy"];
const OFFICE_LOCALES = ["ka", "en"];
const SESSION_COOKIE = "suliko_session";

function enabledModules(): Set<string> {
  return new Set(enabledLocalModules());
}

/** /app/ka/calculator/x -> { locale: "ka", module: "calculator" } */
function parse(pathname: string): { locale: string | null; module: string | null } {
  const [, , locale, module] = pathname.split("/");
  return OFFICE_LOCALES.includes(locale) ? { locale, module: module ?? null } : { locale: null, module: null };
}

export function isOfficePath(pathname: string): boolean {
  return pathname === "/app" || pathname.startsWith("/app/");
}

/**
 * Translate's API (suliko.ge's), which pieces of Translate on an Office screen
 * talk to from the browser: the billing page's payments and cards, the bell's
 * notifications. Without it here, those requests are blocked.
 */
function translateApiOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://content.api24.ge/api").origin;
  } catch {
    return "";
  }
}

/** The support chat, the one outside script a workspace document loads. */
const CHAT = "https://*.crisp.chat";
const CHAT_SOCKETS = "wss://*.crisp.chat";
/** The Lato face of Translate's document editor (features/editor/editor.css). */
const EDITOR_FONT_CSS = "https://fonts.googleapis.com";
const EDITOR_FONT_FILES = "https://fonts.gstatic.com";

/**
 * The workspace's content security policy (Office's screens, and Translate's
 * for someone signed in to Office), with a fresh nonce per request. One policy
 * for both halves: people move between them without a page load, and a policy
 * lasts as long as the page.
 */
function buildCsp(nonce: string, isDev: boolean): string {
  const apiOrigin = process.env.NEXT_PUBLIC_OFFICE_API_ORIGIN ?? "";
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline' ${EDITOR_FONT_CSS} ${CHAT}`,
    `img-src 'self' data: blob: ${translateApiOrigin()} ${CHAT}`,
    `media-src 'self' blob: ${translateApiOrigin()} ${CHAT}`,
    `frame-src 'self' blob: ${CHAT}`,
    `font-src 'self' data: ${EDITOR_FONT_FILES} ${CHAT}`,
    `connect-src 'self' data: blob: ${apiOrigin} ${translateApiOrigin()} ${CHAT} ${CHAT_SOCKETS}`.replace(/\s+/g, " ").trim(),
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `worker-src 'self' blob:`,
    `manifest-src 'self'`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");
}

/** /ka/clients/2 -> { locale: "ka", module: "clients" }; also pl (which Office lacks) and hy. */
/** Office module -> its clean segment: "translations" -> "orders", else itself. */
const cleanName = (module: string) => CLEAN_NAMES[module] ?? module;

/** /ka/clients/2 -> { locale: "ka", module: "clients" }; /ka/orders -> "translations". Also pl. */
function parseClean(pathname: string): { locale: string | null; module: string | null } {
  const [, locale, segment] = pathname.split("/");
  if (!["ka", "en", "pl", "hy"].includes(locale)) return { locale: null, module: null };
  // A clean address that is not the module's name: /ka/orders/12 (translations),
  // /ka/admin/workspaces/billing (admin).
  const read = moduleOfClean(pathname.slice(locale.length + 2));
  if (read) return { locale, module: read.module };
  // An Office module's own name is no clean address when it has another one:
  // /ka/translations/<id> is Translate's result page, /ka/admin Translate's admin.
  if (segment && CLEAN_NAMES[segment]) return { locale, module: null };
  return { locale, module: segment ?? null };
}

/**
 * Translate's bureau assignments were /{locale}/orders until Office's orders
 * took that address; they are /{locale}/assignments now. An old assignment
 * address has a bureau's slug after /orders (/ka/orders/demo-bureau/117), an
 * Office order a number or "new".
 */
function oldAssignmentPath(pathname: string): string | null {
  const m = /^\/(ka|en|pl|hy)\/orders\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!m || /^\d+$/.test(m[2]) || m[2] === "new") return null;
  return `/${m[1]}/assignments/${m[2]}${m[3] ?? ""}`;
}

/** Whether this request might be an Office address: /app/..., or /{locale}/{moved module}. */
export function isOfficeRequest(pathname: string): boolean {
  if (isOfficePath(pathname)) return true;
  const { module } = parseClean(pathname);
  return module !== null && (MOVED_MODULES as readonly string[]).includes(module);
}

/**
 * Office's addresses on this site.
 *
 * A module has a clean address, /ka/clients, which is where its pages are
 * (src/app/[locale]/(main)/(office); the sign-in screens and the full-screen
 * editor in (office-entry)). This adds what Office's own middleware did (CSP with
 * nonce, sign-in gate). Its old address /app/ka/clients redirects there
 * (bookmarks, emails).
 *
 * Returns the response, or null to let the request go on (an /app/api route,
 * a static file in public/app, or this app's 404).
 */
export function officeZone(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  const isMoved = (m: string | null): m is string => m !== null && (MOVED_MODULES as readonly string[]).includes(m);

  // ── Office's server routes /app/api/... (src/app/app/api) ─────────────────
  if (pathname.startsWith("/app/api/")) return null;

  // ── Old address /app/{ka|en}/{module}/... ─────────────────────────────────
  if (isOfficePath(pathname)) {
    const { locale, module } = parse(pathname);
    // The bare /app and /app/ka: Office's home, the dashboard. (The bare /app
    // has answered 404 since a moved module gave this app an /app folder.)
    // Only the exact /app, /app/ka, /app/en: everything else without a locale
    // (/app/api/..., /app/_next/..., /app/manifest.webmanifest) is the Office
    // deployment's and must pass. (Matching on `!module` alone sent the sign-in
    // callback and file downloads to the dashboard.)
    if (/^\/app(?:\/(?:ka|en|hy))?\/?$/.test(pathname)) {
      const lang = locale ?? "ka";
      if (enabledModules().has("dashboard")) return NextResponse.redirect(new URL(`/${lang}/dashboard${search}`, request.url), 307);
      if (!locale) return NextResponse.redirect(new URL(`/app/ka${search}`, request.url), 307);
      return null;
    }
    // A clean address with /app put in front (the sign-in callback does that to
    // where the person was headed): /app/ka/orders/12 -> /ka/orders/12,
    // /app/ka/admin/workspaces -> /ka/admin/workspaces. Office has no such
    // folder and would answer 404.
    const cleanRead = locale ? moduleOfClean(pathname.slice(`/app/${locale}/`.length)) : null;
    if (locale && cleanRead && enabledModules().has(cleanRead.module)) {
      return NextResponse.redirect(new URL(`${pathname.slice("/app".length)}${search}`, request.url), 308);
    }
    if (!locale || !isMoved(module)) return null;
    // /app/ka/translations/12 -> /ka/orders/12
    const rest = pathname.slice(`/app/${locale}/${module}`.length);
    const clean = `/${locale}/${cleanName(module)}${rest}${search}`;
    if (enabledModules().has(module)) {
      // A page load goes to the clean address. A page-data request or a form
      // post from an old tab is answered in place.
      const pageLoad = (request.method === "GET" || request.method === "HEAD") && request.headers.get("rsc") !== "1";
      if (pageLoad) return NextResponse.redirect(new URL(clean, request.url), 308);
      return serveHere(request, locale, clean, module, true);
    }
    return null;
  }

  // ── Clean address /{ka|en|pl}/{moved module}/... ──────────────────────────
  const assignment = oldAssignmentPath(pathname);
  if (assignment) return NextResponse.redirect(new URL(`${assignment}${search}`, request.url), 308);

  const { locale, module } = parseClean(pathname);
  if (!locale || !isMoved(module)) return null;
  const segment = cleanName(module);
  const rest = pathname.slice(`/${locale}/${segment}`.length);
  // Office has no Polish: its screens open in English.
  if (locale === "pl") return NextResponse.redirect(new URL(`/en/${segment}${rest}${search}`, request.url), 307);
  return serveHere(request, locale, `${pathname}${search}`, module);
}

/**
 * Where a signed-out visitor goes: straight into the one sign-in (suliko.ge's
 * normal form, or nothing visible at all if they are already signed in there),
 * and back to `clean` afterwards. No page of Office's own in between.
 */
function signInPath(locale: string, clean: string): string {
  return `/app/api/auth/sso/start?${new URLSearchParams({ locale, next: clean })}`;
}

/** Marks the request as a workspace document's: its policy, its nonce, where it is. */
function workspaceHeaders(request: NextRequest, path: string, csp: string, nonce: string): Headers {
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  // Next reads its nonce from here and stamps it on its own scripts.
  headers.set("content-security-policy", csp);
  headers.set("x-pathname", path);
  // app/[locale]/layout.tsx: which scripts this document may load.
  headers.set("x-suliko-zone", "workspace");
  return headers;
}

function newPolicy(): { csp: string; nonce: string } {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  return { nonce, csp: buildCsp(nonce, process.env.NODE_ENV === "development") };
}

/** Serve a moved module's page: Office's middleware. `clean` is its address with the query. */
function serveHere(
  request: NextRequest,
  locale: string,
  clean: string,
  module: string,
  /** Asked for at its old /app address by a tab from before it moved. */
  oldAddress = false,
): NextResponse {
  const { csp, nonce } = newPolicy();

  // The sign-in screens open without a session; everything else sends the
  // visitor to sign in first, coming back here afterwards.
  if (!request.cookies.has(SESSION_COOKIE) && !PUBLIC_MODULES.includes(module)) {
    // (A link's prefetch lands there too, and starts nothing: Next hides which
    // requests are prefetches from middleware, so the start route tells them apart.)
    const redirect = NextResponse.redirect(new URL(signInPath(locale, clean), request.url));
    redirect.headers.set("Content-Security-Policy", csp);
    return redirect;
  }

  const headers = workspaceHeaders(request, clean, csp, nonce);
  headers.set("x-next-intl-locale", locale);
  const init = { request: { headers } };
  const response = oldAddress
    ? NextResponse.rewrite(new URL(clean, request.url), init)
    : NextResponse.next(init);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

/**
 * Translate's screens for someone signed in to Office: the same policy and the
 * same scripts as Office's, so that moving between the two needs no page load.
 * Null for everyone else, whose pages are as they always were.
 */
export function translateInWorkspace(
  request: NextRequest,
  serve: (request: NextRequest) => NextResponse,
): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (!request.cookies.has(SESSION_COOKIE) || !isTranslateScreen(pathname)) return null;
  const { csp, nonce } = newPolicy();
  const response = serve(
    new NextRequest(request, { headers: workspaceHeaders(request, `${pathname}${search}`, csp, nonce) }),
  );
  response.headers.set("Content-Security-Policy", csp);
  return response;
}
