import { ImageResponse } from 'next/og';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { getSubmissionBySlug } from '@/lib/store';

export const alt = 'AI Wrapped 2026';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamic = 'force-dynamic';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale] = await Promise.all([params, getServerLocale()]);
  const result = await getSubmissionBySlug(slug);
  const s = result?.submission;
  const copy = pick(locale, {
    es: {
      demoTag: 'DEMO · DATOS FICTICIOS',
      createTag: 'CREA EL TUYO',
      headline: 'Del prompt al commit.',
      activeDays: 'días activos',
      streakDays: 'días de racha',
      footer: 'Historial local disponible · datos declarados',
      cta: '¿Y el tuyo? ↗',
    },
    en: {
      demoTag: 'DEMO · SYNTHETIC DATA',
      createTag: 'CREATE YOURS',
      headline: 'From prompt to commit.',
      activeDays: 'active days',
      streakDays: 'day streak',
      footer: 'Local history snapshot · self-reported stats',
      cta: 'How about yours? ↗',
    },
    pt: {
      demoTag: 'DEMO · DADOS SINTÉTICOS',
      createTag: 'CRIE O SEU',
      headline: 'Do prompt ao commit.',
      activeDays: 'dias ativos',
      streakDays: 'dias de sequência',
      footer: 'Histórico local disponível · dados declarados',
      cta: 'E o seu? ↗',
    },
  });

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: 65,
          background: '#141810',
          color: '#eff5e4',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 25 }}>
          <span>aiwrapped / {s?.year || 2026}</span>
          <span>{s?.isDemo ? copy.demoTag : s ? '@' + s.handle : copy.createTag}</span>
        </div>
        <div style={{ display: 'flex', fontSize: 74, fontWeight: 800, letterSpacing: -3, color: '#d4f879' }}>
          {copy.headline}
        </div>
        <div style={{ display: 'flex', gap: 80 }}>
          {[
            [s?.stats.prompts || 0, 'prompts'],
            [s?.stats.activeDays || 0, copy.activeDays],
            [s?.stats.maxStreak || 0, copy.streakDays],
          ].map(([v, l]) => (
            <div key={String(l)} style={{ display: 'flex', flexDirection: 'column' }}>
              <strong style={{ fontSize: 70 }}>{v}</strong>
              <span style={{ fontSize: 20 }}>{l}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 19, color: '#bdc9ad' }}>
          <span>{copy.footer}</span>
          <span>{copy.cta}</span>
        </div>
      </div>
    ),
    size,
  );
}
