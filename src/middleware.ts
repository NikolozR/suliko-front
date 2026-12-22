import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';
import {NextRequest, NextResponse} from 'next/server';
import {PRODUCTS, hasLandingPage} from './shared/constants/products';
import {isOfficeRequest, officeZone, translateInWorkspace} from './office-zone';
import {SESSION_COOKIE} from './office/shared/auth/cookie-name';
import {isLeftoverOfficeSignIn, LOGIN_TICKET_COOKIE, OWNER_COOKIE} from './office/shared/auth/owner';

/** Everything that belongs to one person's Office sign-in. */
const OFFICE_SIGN_IN_COOKIES = [SESSION_COOKIE, LOGIN_TICKET_COOKIE, OWNER_COOKIE];

// Helper function to get default locale based on domain (server-side)
function getDefaultLocaleForDomain(hostname: string): 'ka' | 'en' {
  if (hostname.includes('suliko.ge')) {
    return 'ka';
  }
  if (hostname.includes('suliko.ai') || hostname.includes('suliko.io')) {
    return 'en';
  }
  return 'en'; // fallback
}

// Custom middleware to handle domain-based locale detection
const intlMiddleware = createMiddleware({
  ...routing,
  localeDetection: false
});

/**
 * An Office session whose suliko.ge sign-in has ended, or belongs to someone
 * else now, is dropped before any page reads it (office/shared/auth/owner.ts):
 * from this request, and from the browser.
 */
export default function middleware(request: NextRequest) {
  // The sign-in and sign-out routes replace or end the session themselves, and
  // the sign-out needs it, to end it on the API too.
  const leftover = !request.nextUrl.pathname.startsWith('/app/api/auth/sso/')
    && isLeftoverOfficeSignIn((name) => request.cookies.get(name)?.value, request.headers.get('sec-fetch-site'));
  if (!leftover) return route(request);

  // This also rewrites the request's cookie header, which route() passes on.
  for (const name of OFFICE_SIGN_IN_COOKIES) request.cookies.delete(name);
  const response = route(request);
  for (const name of OFFICE_SIGN_IN_COOKIES) {
    response.cookies.set(name, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }
  return response;
}

function route(request: NextRequest): NextResponse {
  // Polish and Armenian are switched off everywhere, Office included: their
  // addresses (/hy/clients, /app/hy/orders) go to English. This runs before
  // Office's own handling, which no longer knows them.
  const retired = /^(\/app)?\/(pl|hy)(\/.*)?$/.exec(request.nextUrl.pathname);
  if (retired) {
    const url = request.nextUrl.clone();
    url.pathname = `${retired[1] ?? ''}/en${retired[3] ?? ''}`;
    return NextResponse.redirect(url, 307);
  }

  // Suliko Office: /app/..., and the clean addresses of its moved modules.
  if (isOfficeRequest(request.nextUrl.pathname)) {
    return officeZone(request) ?? NextResponse.next({request: {headers: request.headers}});
  }

  // Signed in to Office, the bureau assignments list is Orders' "From bureaus"
  // view. (An assignment's own page stays where it is.)
  const assignments = /^\/(ka|en|pl|hy)\/assignments\/?$/.exec(request.nextUrl.pathname);
  if (assignments && request.cookies.has('suliko_session')) {
    const lang = assignments[1] === 'pl' ? 'en' : assignments[1];
    return NextResponse.redirect(new URL(`/${lang}/orders?view=bureaus`, request.url), 307);
  }

  const hostname = request.headers.get('host') || '';
  
  // Determine default locale based on domain
  const defaultLocale = getDefaultLocaleForDomain(hostname);
  
  const pathname = request.nextUrl.pathname;
  const pathnameHasLocale = routing.locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  // Georgian, English and Armenian have a landing page at their bare address
  // (`[locale]/page.tsx`), so a request for it falls through to the
  // locale-prefixing logic and intlMiddleware below, same as any other page.
  //
  // Polish has none: its bare address hands the visitor on to the English landing. A
  // temporary redirect (307), so the choice can change without browsers or
  // search engines holding on to the old one. The query string stays, so UTM
  // tags and ad click ids reach the page.
  const localeRoot = routing.locales.find((locale) => pathname === `/${locale}` || pathname === `/${locale}/`);
  const rootLocale = localeRoot ?? (pathname === '/' ? defaultLocale : undefined);
  if (rootLocale && !hasLandingPage(rootLocale)) {
    const url = request.nextUrl.clone();
    url.pathname = '/en';
    return NextResponse.redirect(url, 307);
  }

  // /Office and /TRANSLATE are typed by hand: send them to the real address.
  const [, first, second] = pathname.split('/');
  const productSegment = pathnameHasLocale ? second : first;
  if (productSegment && productSegment !== productSegment.toLowerCase()
      && (PRODUCTS as readonly string[]).includes(productSegment.toLowerCase())) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(productSegment, productSegment.toLowerCase());
    return NextResponse.redirect(url, 308);
  }

  // If no locale in path, redirect to domain-specific default
  if (!pathnameHasLocale) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === '/' ? `/${defaultLocale}` : `/${defaultLocale}${pathname}`;
    return NextResponse.redirect(url, 302);
  }

  return translateInWorkspace(request, intlMiddleware) ?? intlMiddleware(request);
}

export const config = {
  // /app is Suliko Office: see office-zone.ts.
  matcher: '/((?!api|trpc|_next|_vercel|payment|.*\\..*).*)'
};