import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';
import {NextRequest, NextResponse} from 'next/server';
import {HOME_PRODUCT, PRODUCTS, hasLandingPage} from './shared/constants/products';
import {isOfficeRequest, officeZone} from './office-zone';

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

export default function middleware(request: NextRequest) {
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
    return officeZone(request) ?? NextResponse.next();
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
  // Polish has none: its bare address hands the visitor on to HOME_PRODUCT. A
  // temporary redirect (307), so the choice can change without browsers or
  // search engines holding on to the old one. The query string stays, so UTM
  // tags and ad click ids reach the page.
  const localeRoot = routing.locales.find((locale) => pathname === `/${locale}` || pathname === `/${locale}/`);
  const rootLocale = localeRoot ?? (pathname === '/' ? defaultLocale : undefined);
  if (rootLocale && !hasLandingPage(rootLocale)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${rootLocale}/${HOME_PRODUCT}`;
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
    return Response.redirect(url);
  }

  return intlMiddleware(request);
}

export const config = {
  // /app is Suliko Office: see office-zone.ts.
  matcher: '/((?!api|trpc|_next|_vercel|payment|.*\\..*).*)'
};