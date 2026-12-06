import Link from 'next/link';
import { ArrowRight, ArrowUpRight, LockKeyhole, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { HubShell } from '@/components/hub-shell';
import { HeroEditionCard } from '@/components/rewind-premiere';
import { RewindArt } from '@/components/rewind-art';

const sources = ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI', 'T3 Code', 'Antigravity'];
const previews = [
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
] as const;

export default function Home() {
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
              AI WRAPPED · EDICIÓN 2026
            </p>
            <h1 id="hero-title">
              Tu año tiene
              <br />
              <em>personalidad.</em>
            </h1>
            <p>
              Tus mejores ideas, tus bugs más tercos y las conversaciones con IA que valía la pena recordar — en tarjetas 3D con memes y roasts listas para compartir.
            </p>
            <div className="edition-actions">
              <Link className="primary-action" href="/upload">
                Generar mi Wrapped <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
              <Link className="secondary-action" href="/upload?demo=1">
                Probar en 1 clic <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="rewind-local-strip is-hero-strip">
              <span>
                <ShieldCheck size={13} aria-hidden="true" /> Sin cuenta
              </span>
              <span>
                <Terminal size={13} aria-hidden="true" /> Procesamiento local
              </span>
              <span>
                <Sparkles size={13} aria-hidden="true" /> Exportación PNG 4K
              </span>
            </div>
          </div>

          <HeroEditionCard year={2026} />
        </section>

        <section className="rewind-preview" aria-labelledby="rewind-preview-title">
          <div className="rewind-section-heading">
            <div>
              <p className="eyebrow">CADA TARJETA, UN MUNDO</p>
              <h2 id="rewind-preview-title">Conoce tu otro yo digital.</h2>
              <p>Una muestra con datos ficticios.</p>
            </div>
            <Link className="text-action" href="/upload?demo=1">
              Explorar demo <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="rewind-preview-grid">
            {previews.map(item => (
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
            De tus logs
            <br /> al grupo.
          </h2>
          <ol>
            <li>
              <div>
                <h3>Copia el prompt</h3>
                <p>Tu asistente reúne los datos y propone historias.</p>
              </div>
            </li>
            <li>
              <div>
                <h3>Importa tu JSON</h3>
                <p>Combina tus equipos y tus cuentas en el navegador.</p>
              </div>
            </li>
            <li>
              <div>
                <h3>Revive el año</h3>
                <p>Recorre las tarjetas 3D y descarga la que quieras compartir.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="edition-sources" aria-labelledby="edition-sources-heading">
          <h2 id="edition-sources-heading">Desde tu historial local</h2>
          <ul>
            {sources.map(source => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          <Link href="/repo">
            Ver cobertura <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </section>

        <section className="edition-privacy">
          <LockKeyhole size={24} aria-hidden="true" />
          <div>
            <h2>Tus datos se quedan contigo.</h2>
            <p>El historial se procesa en tu navegador. Es open source y puedes empezar sin cuenta.</p>
          </div>
          <Link className="text-action" href="/repo">
            Leer el método <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </HubShell>
  );
}
