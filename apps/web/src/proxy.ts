import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE, parseLocaleParam } from '@/lib/i18n';

export const LOCALE_HEADER = 'x-ia-wrapped-locale';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow clean shareable locale entry links: /en, /es, /pt (preserving UTM and other query params).
  if (pathname === '/en' || pathname === '/es' || pathname === '/pt') {
    const targetLocale = pathname.slice(1);
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/';
    redirectUrl.searchParams.set('lang', targetLocale);
    const response = NextResponse.redirect(redirectUrl);
    response.cookies.set(LOCALE_COOKIE, targetLocale, {
      path: '/',
      maxAge: COOKIE_MAX_AGE,
      sameSite: 'lax',
    });
    return response;
  }

  const requested = parseLocaleParam(request.nextUrl.searchParams.get('lang'));
  if (!requested) {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, requested);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.cookies.set(LOCALE_COOKIE, requested, {
    path: '/',
    maxAge: COOKIE_MAX_AGE,
    sameSite: 'lax',
  });
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|memes|images|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|css|js|map)$).*)',
  ],
};
