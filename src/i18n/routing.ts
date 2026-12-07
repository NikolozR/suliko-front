import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
  // Polish and Armenian are switched off: only Georgian and English are served.
  // locales: ['en', 'ka', 'pl', 'hy'],
  locales: ['en', 'ka'],
  defaultLocale: 'ka',
  localeDetection: false
});