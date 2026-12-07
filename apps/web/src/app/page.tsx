import Link from 'next/link';
import { ArrowRight, ArrowUpRight, LockKeyhole, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { HubShell } from '@/components/hub-shell';
import { HeroEditionCard } from '@/components/rewind-premiere';
import { RewindArt } from '@/components/rewind-art';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';

const sources = ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI', 'T3 Code', 'Antigravity'];

export default async function Home() {
  const locale = await getServerLocale();
  const copy = pick(locale, {
    es: {
      eyebrow: 'AI WRAPPED · EDICIÓN 2026',
      heroLead: 'Tu año tiene',
      heroEm: 'personalidad.',
      heroDesc:
        'Tus mejores ideas, tus bugs más tercos y las conversaciones con IA que valía la pena recordar — en tarjetas 3D con memes y roasts listas para compartir.',
      ctaPrimary: 'Generar mi Wrapped',
      ctaDemo: 'Probar en 1 clic',
      stripNoAccount: 'Sin cuenta',
      stripLocal: 'Procesamiento local',
      stripExport: 'Exportación PNG 4K',
      previewEyebrow: 'CADA TARJETA, UN MUNDO',
      previewTitle: 'Conoce tu otro yo digital.',
      previewSub: 'Una muestra con datos ficticios.',
      previewLink: 'Explorar demo',
      previews: [
        {
          theme: 'lavender',
          art: 'orb',
          badge: 'ARQUETIPO · 01',
          stat: '1,420',
          unit: 'prompts',
          label: 'Tu personalidad',
          title: 'Arquitecto de medianoche',
          detail: 'Descubre el ritmo que marcó tu año.',
        },
        {
          theme: 'orange',
          art: 'wave',
          badge: 'TERMINAL · 02',
          stat: '19×',
          unit: 'reintentos',
          label: 'Las tomas falsas',
          title: 'Otra vez el mismo bug',
          detail: 'Todo año merece una escena poscréditos.',
        },
        {
          theme: 'lime',
          art: 'bars',
          badge: 'RACHA · 03',
          stat: '42d',
          unit: 'seguidos',
          label: 'Tu año en código',
          title: 'Del prompt al commit',
          detail: 'Tus rachas y tus meses más intensos.',
        },
      ] as const,
      guideTitleTop: 'De tus logs',
      guideTitleBottom: 'al grupo.',
      steps: [
        {
          title: 'Copia el prompt',
          detail: 'Tu asistente reúne los datos y propone historias.',
        },
        {
          title: 'Importa tu JSON',
          detail: 'Combina tus equipos y tus cuentas en el navegador.',
        },
        {
          title: 'Revive el año',
          detail: 'Recorre las tarjetas 3D y descarga la que quieras compartir.',
        },
      ],
      sourcesTitle: 'Desde tu historial local',
      sourcesLink: 'Ver cobertura',
      privacyTitle: 'Tus datos se quedan contigo.',
      privacyBody: 'El historial se procesa en tu navegador. Es open source y puedes empezar sin cuenta.',
      privacyLink: 'Leer el método',
    },
    en: {
      eyebrow: 'AI WRAPPED · 2026 EDITION',
      heroLead: 'Your year has',
      heroEm: 'personality.',
      heroDesc:
        'Your best ideas, stubbornest bugs, and the AI chats worth remembering — turned into 3D cards with memes and roasts ready to share.',
      ctaPrimary: 'Generate my Wrapped',
      ctaDemo: 'Try in 1 click',
      stripNoAccount: 'No account',
      stripLocal: 'Local processing',
      stripExport: '4K PNG export',
      previewEyebrow: 'EACH CARD, A WORLD',
      previewTitle: 'Meet your digital alter ego.',
      previewSub: 'A sample rendered with synthetic data.',
      previewLink: 'Explore demo',
      previews: [
        {
          theme: 'lavender',
          art: 'orb',
          badge: 'ARCHETYPE · 01',
          stat: '1,420',
          unit: 'prompts',
          label: 'Your personality',
          title: 'Midnight architect',
          detail: 'Uncover the rhythm that defined your year.',
        },
        {
          theme: 'orange',
          art: 'wave',
          badge: 'TERMINAL · 02',
          stat: '19×',
          unit: 'retries',
          label: 'The outtakes',
          title: 'Same bug all over again',
          detail: 'Every year deserves a post-credits scene.',
        },
        {
          theme: 'lime',
          art: 'bars',
          badge: 'STREAK · 03',
          stat: '42d',
          unit: 'in a row',
          label: 'Your year in code',
          title: 'From prompt to commit',
          detail: 'Your longest streaks and peak months.',
        },
      ] as const,
      guideTitleTop: 'From your logs',
      guideTitleBottom: 'to the group chat.',
      steps: [
        {
          title: 'Copy the prompt',
          detail: 'Your assistant gathers the numbers and drafts your stories.',
        },
        {
          title: 'Import your JSON',
          detail: 'Combine machines and accounts right inside your browser.',
        },
        {
          title: 'Relive the year',
          detail: 'Swipe through 3D cards and download any card you want to share.',
        },
      ],
      sourcesTitle: 'From your local history',
      sourcesLink: 'See coverage',
      privacyTitle: 'Your data stays with you.',
      privacyBody: 'History parsing happens inside your browser. It is open source and requires no account.',
      privacyLink: 'Read the method',
    },
    pt: {
      eyebrow: 'AI WRAPPED · EDIÇÃO 2026',
      heroLead: 'Seu ano tem',
      heroEm: 'personalidade.',
      heroDesc:
        'Suas melhores ideias, seus bugs mais teimosos e as conversas com IA que valeram a pena lembrar — em cards 3D com memes e roasts prontos para compartilhar.',
      ctaPrimary: 'Gerar meu Wrapped',
      ctaDemo: 'Testar em 1 clique',
      stripNoAccount: 'Sem conta',
      stripLocal: 'Processamento local',
      stripExport: 'Exportação PNG 4K',
      previewEyebrow: 'CADA CARD, UM MUNDO',
      previewTitle: 'Conheça seu alter ego digital.',
      previewSub: 'Uma amostra com dados sintéticos.',
      previewLink: 'Explorar demo',
      previews: [
        {
          theme: 'lavender',
          art: 'orb',
          badge: 'ARQUÉTIPO · 01',
          stat: '1,420',
          unit: 'prompts',
          label: 'Sua personalidade',
          title: 'Arquiteto da meia-noite',
          detail: 'Descubra o ritmo que definiu o seu ano.',
        },
        {
          theme: 'orange',
          art: 'wave',
          badge: 'TERMINAL · 02',
          stat: '19×',
          unit: 'tentativas',
          label: 'Os erros de gravação',
          title: 'O mesmo bug de novo',
          detail: 'Todo ano merece uma cena pós-créditos.',
        },
        {
          theme: 'lime',
          art: 'bars',
          badge: 'SEQUÊNCIA · 03',
          stat: '42d',
          unit: 'seguidos',
          label: 'Seu ano em código',
          title: 'Do prompt ao commit',
          detail: 'Suas maiores sequências e meses mais intensos.',
        },
      ] as const,
      guideTitleTop: 'Dos seus logs',
      guideTitleBottom: 'para o grupo.',
      steps: [
        {
          title: 'Copie o prompt',
          detail: 'Seu assistente reúne os números e cria suas histórias.',
        },
        {
          title: 'Importe seu JSON',
          detail: 'Combine máquinas e contas direto no navegador.',
        },
        {
          title: 'Reviva o ano',
          detail: 'Navegue pelos cards 3D e baixe o que quiser compartilhar.',
        },
      ],
      sourcesTitle: 'Do seu histórico local',
      sourcesLink: 'Ver cobertura',
      privacyTitle: 'Seus dados ficam com você.',
      privacyBody: 'Todo o histórico é processado no navegador. É open source e você começa sem criar conta.',
      privacyLink: 'Ler o método',
    },
  });

  return (
    <HubShell>
      <div className="rewind-home is-cinematic">
        <div className="landing-atmosphere" aria-hidden="true">
          <div className="landing-grid-bg" />
          <div className="landing-glow-a" />
          <div className="landing-glow-b" />
        </div>

        <section className="rewind-hero is-showcase" aria-labelledby="hero-title">
          <div className="rewind-hero-copy">
            <p className="eyebrow landing-live-eyebrow">
              <i className="live-pulse-dot" aria-hidden="true" />
              {copy.eyebrow}
            </p>
            <h1 id="hero-title">
              {copy.heroLead}
              <br />
              <em>{copy.heroEm}</em>
            </h1>
            <p>{copy.heroDesc}</p>
            <div className="edition-actions">
              <Link className="primary-action" href="/upload">
                {copy.ctaPrimary} <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
              <Link className="secondary-action" href="/upload?demo=1">
                {copy.ctaDemo} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="rewind-local-strip is-hero-strip">
              <span>
                <ShieldCheck size={13} aria-hidden="true" /> {copy.stripNoAccount}
              </span>
              <span>
                <Terminal size={13} aria-hidden="true" /> {copy.stripLocal}
              </span>
              <span>
                <Sparkles size={13} aria-hidden="true" /> {copy.stripExport}
              </span>
            </div>
          </div>

          <HeroEditionCard year={2026} />
        </section>

        <section className="rewind-preview" aria-labelledby="rewind-preview-title">
          <div className="rewind-section-heading">
            <div>
              <p className="eyebrow">{copy.previewEyebrow}</p>
              <h2 id="rewind-preview-title">{copy.previewTitle}</h2>
              <p>{copy.previewSub}</p>
            </div>
            <Link className="text-action" href="/upload?demo=1">
              {copy.previewLink} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="rewind-preview-grid">
            {copy.previews.map(item => (
              <article key={item.art} className={`rewind-example rewind-theme-${item.theme} is-showcase-card`}>
                <div className="example-top">
                  <p className="story-label">{item.label}</p>
                  <span className="example-badge">{item.badge}</span>
                </div>
                <div className="example-stat-row">
                  <strong>{item.stat}</strong>
                  <span>{item.unit}</span>
                </div>
                <RewindArt kind={item.art} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="edition-guide" aria-labelledby="edition-guide-heading">
          <h2 id="edition-guide-heading">
            {copy.guideTitleTop}
            <br /> {copy.guideTitleBottom}
          </h2>
          <ol>
            {copy.steps.map(step => (
              <li key={step.title}>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="edition-sources" aria-labelledby="edition-sources-heading">
          <h2 id="edition-sources-heading">{copy.sourcesTitle}</h2>
          <ul>
            {sources.map(source => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          <Link href="/repo">
            {copy.sourcesLink} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </section>

        <section className="edition-privacy">
          <LockKeyhole size={24} aria-hidden="true" />
          <div>
            <h2>{copy.privacyTitle}</h2>
            <p>{copy.privacyBody}</p>
          </div>
          <Link className="text-action" href="/repo">
            {copy.privacyLink} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </HubShell>
  );
}
