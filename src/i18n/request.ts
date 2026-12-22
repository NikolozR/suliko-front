import {getRequestConfig} from 'next-intl/server';
import {hasLocale} from 'next-intl';
import {routing} from './routing';
import {headers} from 'next/headers';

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
 
export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale;

  // Get default locale based on domain
  const headersList = await headers();
  const hostname = headersList.get('host') || '';
  const defaultLocale = getDefaultLocaleForDomain(hostname);
  
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : defaultLocale;
 
  // Both halves' texts, for server components: Translate's and Office's, whose
  // namespaces never share a name (Office's start in lower case; there is one
  // app, so a page of either may be drawn in the same request). What reaches the
  // browser is picked where a provider is: app/[locale]/layout.tsx and
  // office/i18n/client-messages.tsx.
  const [translate, office] = await Promise.all([
    import(`../../messages/${locale}.json`),
    import(`../office/messages/${locale}.json`)
  ]);
  return {
    locale,
    messages: {...office.default, ...translate.default}
  };
});