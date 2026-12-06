import { cookies } from 'next/headers';
import { LOCALE_COOKIE, type Locale, normalizeLocale } from './i18n';

/** Read the persisted UI language cookie on the server, defaulting to Spanish. */
export async function getServerLocale(): Promise<Locale> {
  try {
    const store = await cookies();
    return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
  } catch {
    return 'es';
  }
}
