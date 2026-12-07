import Link from 'next/link';
import { HubShell } from '@/components/hub-shell';
import { fmtNumber, pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { listSubmissions } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function Community() {
  const locale = await getServerLocale();
  const real = (await listSubmissions()).filter(s => !s.isDemo && s.includeInLeaderboard);
  const copy = pick(locale, {
    es: {
      eyebrow: 'COMUNIDAD · PARTICIPACIÓN VOLUNTARIA',
      title: 'Historias compartidas.',
      subtitle: `${real.length} perfiles publicados voluntariamente. Datos declarados: no verificamos la identidad ni la integridad del historial. Las demos no entran aquí.`,
      days: 'días',
      viewWrapped: 'Ver Wrapped ↗',
      emptyTitle: 'La primera historia puede ser la tuya.',
      emptyBody: 'No necesitas publicar un perfil para descargar tus tarjetas.',
      createMine: 'Crear mi Wrapped ↗',
      notice:
        'Los historiales tienen distinta cobertura. Más prompts no significa más productividad. No mostramos percentiles sin una muestra mínima de 20 perfiles reales.',
    },
    en: {
      eyebrow: 'COMMUNITY · OPT-IN DIRECTORY',
      title: 'Shared stories.',
      subtitle: `${real.length} profiles published voluntarily. Self-reported stats: we do not verify identity or history completeness. Demos stay out of this list.`,
      days: 'days',
      viewWrapped: 'View Wrapped ↗',
      emptyTitle: 'The first story can be yours.',
      emptyBody: 'You do not need to publish a profile to download your cards.',
      createMine: 'Create my Wrapped ↗',
      notice:
        'Histories vary in source coverage. More prompts do not mean higher productivity. We do not display percentiles until at least 20 real profiles are listed.',
    },
    pt: {
      eyebrow: 'COMUNIDADE · PARTICIPAÇÃO VOLUNTÁRIA',
      title: 'Histórias compartilhadas.',
      subtitle: `${real.length} perfis publicados voluntariamente. Dados declarados: não verificamos identidade nem integridade do histórico. Demos não entram aqui.`,
      days: 'dias',
      viewWrapped: 'Ver Wrapped ↗',
      emptyTitle: 'A primeira história pode ser a sua.',
      emptyBody: 'Você não precisa publicar um perfil para baixar seus cards.',
      createMine: 'Criar meu Wrapped ↗',
      notice:
        'Os históricos têm coberturas diferentes. Mais prompts não significam maior produtividade. Não exibimos percentis com menos de 20 perfis reais.',
    },
  });

  return (
    <HubShell>
      <div className="page-heading">
        <p className="eyebrow">{copy.eyebrow}</p>
        <h1>{copy.title}</h1>
        <p>{copy.subtitle}</p>
      </div>
      {real.length ? (
        <div className="coverage-list">
          {real.map(s => (
            <Link className="panel" href={`/u/${s.slug}`} key={s.id}>
              <h2>@{s.handle}</h2>
              <p>
                {fmtNumber(s.stats.prompts, locale)} prompts · {s.stats.activeDays} {copy.days} · {s.year}
              </p>
              <span className="text-action">{copy.viewWrapped}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="panel">
          <h2>{copy.emptyTitle}</h2>
          <p>{copy.emptyBody}</p>
          <Link className="primary-action" href="/upload">
            {copy.createMine}
          </Link>
        </div>
      )}
      <p className="notice" style={{ marginTop: 24 }}>
        {copy.notice}
      </p>
    </HubShell>
  );
}
