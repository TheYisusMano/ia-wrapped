import { NextRequest, NextResponse } from 'next/server';
import { GITHUB_USERNAME_RE, parsePublicContributionsHtml } from '@/lib/github-web';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawUser = (searchParams.get('username') || '').trim().replace(/^@/, '');
  const yearParam = Number(searchParams.get('year') || new Date().getFullYear());
  const currentYear = new Date().getFullYear();

  if (!GITHUB_USERNAME_RE.test(rawUser)) {
    return NextResponse.json({ error: 'Usuario de GitHub inválido.' }, { status: 400 });
  }
  if (!Number.isInteger(yearParam) || yearParam < 2000 || yearParam > currentYear) {
    return NextResponse.json({ error: 'El año debe estar entre 2000 y el año actual.' }, { status: 400 });
  }

  const from = `${yearParam}-01-01`;
  const to = `${yearParam}-12-31`;
  const url = `https://github.com/users/${encodeURIComponent(rawUser)}/contributions?from=${from}&to=${to}`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'ia-wrapped-web/1.0',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });

    if (res.status === 404) {
      return NextResponse.json({ error: `No existe el usuario @${rawUser} en GitHub.` }, { status: 404 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: `GitHub respondió con estado ${res.status}.` }, { status: 502 });
    }

    const html = await res.text();
    const summary = parsePublicContributionsHtml(html, rawUser, yearParam);
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'No se pudo consultar GitHub.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
