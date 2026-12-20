import { cookies, headers } from 'next/headers';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  type Locale,
  parseAcceptLanguage,
  parseLocaleParam,
} from './i18n';

const LOCALE_HEADER = 'x-ia-wrapped-locale';

/** Resolve the SSR locale from ?lang (via proxy header), cookie, Accept-Language, then Spanish default. */
export async function getServerLocale(): Promise<Locale> {
  try {
    const reqHeaders = await headers();
    const fromQuery = parseLocaleParam(reqHeaders.get(LOCALE_HEADER));
    if (fromQuery) return fromQuery;

    const store = await cookies();
    const fromCookie = parseLocaleParam(store.get(LOCALE_COOKIE)?.value);
    if (fromCookie) return fromCookie;

    const fromHeader = parseAcceptLanguage(reqHeaders.get('accept-language'));
    if (fromHeader) return fromHeader;
  } catch {
    return DEFAULT_LOCALE;
  }
  return DEFAULT_LOCALE;
}
