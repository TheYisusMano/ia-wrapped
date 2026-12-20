import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { parseAcceptLanguage, parseLocaleParam, pick } from '@/lib/i18n';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SIZE = { width: 1200, height: 630 };

export async function GET(request: NextRequest) {
  const locale =
    parseLocaleParam(request.nextUrl.searchParams.get('lang')) ??
    parseAcceptLanguage(request.headers.get('accept-language')) ??
    'es';

  const copy = pick(locale, {
    es: {
      badge: 'LOCAL · OPEN SOURCE ↗',
      line1: 'Un prompt más.',
      line2: 'Y cierro.',
      footer: 'Tus prompts. Tus rachas. Tu Wrapped. → Pruébalo en 1 clic.',
    },
    en: {
      badge: 'LOCAL-FIRST · OPEN SOURCE ↗',
      line1: 'One more prompt.',
      line2: "Then I'm done.",
      footer: 'Your prompts. Your streaks. Your Wrapped. → Try the 1-click demo.',
    },
    pt: {
      badge: 'LOCAL · OPEN SOURCE ↗',
      line1: 'Só mais um prompt.',
      line2: 'E eu fecho.',
      footer: 'Seus prompts. Suas sequências. Seu Wrapped. → Teste em 1 clique.',
    },
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 70,
          background: '#141810',
          color: '#eff5e4',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26 }}>
          <span>aiwrapped / 2026</span>
          <span style={{ color: '#d4f879' }}>{copy.badge}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 80, fontWeight: 800, letterSpacing: -4 }}>{copy.line1}</span>
          <span style={{ fontSize: 80, fontWeight: 800, letterSpacing: -4, color: '#d4f879' }}>
            {copy.line2}
          </span>
        </div>
        <div style={{ display: 'flex', fontSize: 25 }}>{copy.footer}</div>
      </div>
    ),
    SIZE,
  );
}
