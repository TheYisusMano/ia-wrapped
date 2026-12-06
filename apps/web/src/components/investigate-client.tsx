'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { domToPng } from 'modern-screenshot';
import {
  AlertOctagon,
  Download,
  FileJson,
  Laugh,
  Radar,
  RefreshCw,
  Skull,
  Timer,
  Upload,
} from 'lucide-react';
import {
  derivePromptInvestigation,
  normalizeWrappedInput,
  sanitizePayload,
  type PromptInvestigation,
  type PromptSuspect,
  type SubmissionSummary,
} from '@ai-wrapped/core';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const CATEGORY_META: Record<
  PromptSuspect['category'],
  { title: string; badge: 'coral' | 'mint' | 'amber' | 'lavender'; border: string; glow: string; icon: typeof Skull }
> = {
  worst: {
    title: 'EXPEDIENTE #01 · PEOR PROMPT',
    badge: 'coral',
    border: 'border-[#ff6b4a]/45',
    glow: 'bg-[radial-gradient(circle_at_90%_10%,rgba(255,107,74,0.22),transparent_65%),#141218]',
    icon: Skull,
  },
  funniest: {
    title: 'EXPEDIENTE #02 · EL MÁS GRACIOSO',
    badge: 'mint',
    border: 'border-[#8fd65b]/45',
    glow: 'bg-[radial-gradient(circle_at_90%_10%,rgba(143,214,91,0.20),transparent_65%),#121614]',
    icon: Laugh,
  },
  impatient: {
    title: 'EXPEDIENTE #03 · PACIENCIA EN CERO',
    badge: 'amber',
    border: 'border-[#f3b54a]/45',
    glow: 'bg-[radial-gradient(circle_at_90%_10%,rgba(243,181,74,0.20),transparent_65%),#171512]',
    icon: Timer,
  },
  weirdest: {
    title: 'EXPEDIENTE #04 · SIDE-QUEST EXTRAÑO',
    badge: 'lavender',
    border: 'border-[#c5c4ff]/45',
    glow: 'bg-[radial-gradient(circle_at_90%_10%,rgba(197,196,255,0.22),transparent_65%),#15141e]',
    icon: AlertOctagon,
  },
};

export function InvestigateClient({
  submissions,
  initialSlug,
}: {
  submissions: SubmissionSummary[];
  initialSlug: string;
}) {
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);
  const [localLabel, setLocalLabel] = useState<string | null>(null);
  const [localInvestigation, setLocalInvestigation] = useState<PromptInvestigation | null>(null);
  const [scanStep, setScanStep] = useState(4);
  const [scanVersion, setScanVersion] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dossierRef = useRef<HTMLDivElement>(null);

  const currentSub = submissions.find(s => s.slug === selectedSlug) || submissions[0];
  const investigation = localInvestigation ?? derivePromptInvestigation(currentSub.payload);
  const subjectName = localLabel ?? `@${currentSub.handle} (${currentSub.machineLabel})`;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setScanStep(4);
      return;
    }
    setScanStep(0);
    const t1 = setTimeout(() => setScanStep(1), 160);
    const t2 = setTimeout(() => setScanStep(2), 340);
    const t3 = setTimeout(() => setScanStep(3), 520);
    const t4 = setTimeout(() => setScanStep(4), 720);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [selectedSlug, localLabel, scanVersion]);

  function handleSelectProfile(slug: string) {
    setLocalInvestigation(null);
    setLocalLabel(null);
    setParseError(null);
    setSelectedSlug(slug);
  }

  async function handleLocalFile(file: File) {
    setParseError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const clean = sanitizePayload(normalizeWrappedInput(parsed), false);
      const inv = derivePromptInvestigation(clean);
      setLocalInvestigation(inv);
      setLocalLabel(`Archivo local: ${file.name}`);
    } catch {
      setParseError('No se pudo leer el Wrapped. Elige un archivo wrapped.json exportado desde AI Wrapped.');
    }
  }

  async function exportDossierPng() {
    if (!dossierRef.current) return;
    setDownloading(true);
    try {
      const url = await domToPng(dossierRef.current, { backgroundColor: '#0a0a0e', scale: 2.5 });
      const a = document.createElement('a');
      a.href = url;
      a.download = `${localLabel ? 'local' : currentSub.slug}-expediente-extranio.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  const featuredCards = [
    investigation.worst,
    investigation.funniest,
    investigation.impatient,
    investigation.weirdest,
  ].filter((x): x is PromptSuspect => Boolean(x));

  return (
    <div className="wrapped-tool editorial-investigate flex flex-col gap-6">
      {/* Strange Forensic Chamber Frame */}
      <section className="tool-heading relative overflow-hidden rounded-2xl border border-[#f3b54a]/35 bg-[#0c0c13] p-5 shadow-[0_0_60px_rgba(243,181,74,0.08)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(197,196,255,0.08) 3px, rgba(197,196,255,0.08) 4px)',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff6b4a]/40 bg-[#ff6b4a]/10 px-2.5 py-0.5 text-[#ff8a70]">
                <Radar className="size-3.5 motion-safe:animate-pulse" />
                <span>CÁMARA ANÓMALA · FORENSE DE PROMPTS</span>
              </span>
              <span className="text-[#9e9cb6]">MODO LECTURA SANITIZADA</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              ¿Cuál fue tu peor prompt o el más gracioso?
            </h1>
            <p className="max-w-2xl text-xs font-medium leading-relaxed text-[#c2c1d6] sm:text-sm">
              Esta ventana extraña escanea tus conversaciones en busca del detonante de errores 429/503, los prompts
              de 1 carácter, la negociación afectiva con tu MCP y las desviaciones más raras del año.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setScanVersion(version => version + 1)}
            >
              <RefreshCw />
              <span>Re-escanear</span>
            </Button>
            <Button variant="chaos" size="sm" disabled={downloading} onClick={exportDossierPng}>
              <Download />
              <span>{downloading ? 'Generando PNG...' : 'Descargar Expediente'}</span>
            </Button>
          </div>
        </div>

        {/* Target selector + Local Dropzone */}
        <div className="relative z-10 mt-5 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="rounded-xl border border-white/10 bg-[#13131c] p-3.5 lg:col-span-7">
            <div className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#b4b2cf]">
              Elegir sujeto de estudio ({submissions.length} disponibles)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {submissions.map(s => {
                const active = !localInvestigation && currentSub.slug === s.slug;
                return (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => handleSelectProfile(s.slug)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? 'irid-pill-bg text-[#121216]'
                        : 'border border-white/10 bg-[#1a1a25] text-[#d6d4ea] hover:border-[#c5c4ff]/45'
                    }`}
                  >
                    @{s.handle} {s.isDemo ? '· Demo' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleLocalFile(f);
            }}
            className="flex flex-col justify-between gap-2 rounded-xl border border-dashed border-[#f3b54a]/45 bg-[#161419] p-3.5 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#f3b54a]">
                <FileJson className="size-4" />
                <span>Analizar tu JSON aquí mismo (sin subirlo)</span>
              </div>
              <Button variant="aura" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload />
                <span>Abrir .json</span>
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) handleLocalFile(f);
                }}
              />
            </div>
            {parseError ? (
              <p role="alert" className="text-[11px] font-semibold text-[#ff6b4a]">{parseError}</p>
            ) : (
              <p className="font-mono text-[10.5px] text-[#b4b2cf]">
                {localLabel ? `Analizando en RAM: ${localLabel}` : 'Arrastra wrapped.json · corre 100% en tu navegador.'}
              </p>
            )}
          </div>
        </div>

        {/* Live Telemetry Log Strip */}
        <div className="relative z-10 mt-4 rounded-xl border border-[#c5c4ff]/20 bg-black/55 px-4 py-3 font-mono text-[11px] text-[#b8b6d9]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[#8fd65b]">
            <span>&gt; TARGET_LOCKED: {subjectName}</span>
            <span>STATUS: {scanStep >= 4 ? '4 EXPEDIENTES AISLADOS' : 'ESCANEANDO TRANSCRIPCIONES...'}</span>
          </div>
          {scanStep >= 1 && <div>&gt; Filtrando ráfagas 429/503, bucles de repetición y prompts miniatura...</div>}
          {scanStep >= 2 && <div>&gt; Detectando cambios absurdos de contexto, humor involuntario y frases de pánico...</div>}
          {scanStep >= 3 && (
            <div className="text-[#f3b54a]">
              &gt; Alerta máxima: {featuredCards[0]?.quote ? `«${featuredCards[0].quote.slice(0, 72)}»` : 'sin detonante extremo'}
            </div>
          )}
        </div>
      </section>

      {/* Exportable Dossier Grid */}
      <div ref={dossierRef} className="tool-panel flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0d0d13] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <div className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-[#f3b54a]">
              EXPEDIENTE FORENSE 2026 · {subjectName}
            </div>
            <div className="text-xs font-medium text-[#b4b2cf]">
              {!localInvestigation && currentSub.isDemo
                ? 'Nota: este perfil es un Benchmark Demo sintético.'
                : 'Citas reales sanitizadas extraídas de logs locales.'}
            </div>
          </div>
          {!localInvestigation && (
            <Button asChild variant="secondary" size="sm">
              <Link href={`/party?a=${currentSub.slug}`}>Comparar en Party</Link>
            </Button>
          )}
        </div>

        {featuredCards.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#14141c] p-6 text-center text-sm text-[#c2c1d6]">
            Este perfil no registró prompts sospechosos ni eventos de caos suficientes todavía. Ejecuta{' '}
            <code className="font-mono text-[#8fd65b]">extract_wrapped</code> en local para generar el análisis completo.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {featuredCards.map(item => {
              const meta = CATEGORY_META[item.category];
              const Icon = meta.icon;
              return (
                <article
                  key={`${item.category}-${item.timestamp}`}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-5 ${meta.border} ${meta.glow}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon className="size-4 text-white" />
                      <span className="font-mono text-[10.5px] font-black tracking-wider text-white/90">
                        {meta.title}
                      </span>
                    </div>
                    <Badge variant={meta.badge}>Gravedad {item.score}/100</Badge>
                  </div>

                  <div>
                    <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-[#c5c4ff]">
                      {item.label}
                    </div>
                    <blockquote className="rounded-xl border border-white/10 bg-black/45 px-3.5 py-3 font-mono text-sm font-bold leading-snug text-white">
                      “{item.quote}”
                    </blockquote>
                  </div>

                  <div className="flex flex-col gap-1 border-t border-white/10 pt-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[#9e9cb6]">
                      <span>{item.context}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="font-semibold text-[#f3b54a]">{item.damageReport}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Full Secondary Suspects Timeline */}
        {investigation.suspects.length > 0 && (
          <div className="mt-1 rounded-xl border border-white/10 bg-[#13131b] p-4">
            <h2 className="mb-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#c5c4ff]">
              Todos los hallazgos del archivo ({investigation.suspects.length})
            </h2>
            <div className="flex flex-col divide-y divide-dotted divide-white/10">
              {investigation.suspects.map((s, idx) => (
                <div key={`${idx}-${s.quote.slice(0, 16)}`} className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <span className="mr-2 font-mono text-[10px] font-bold text-[#f3b54a]">[{s.label}]</span>
                    <span className="font-semibold text-white">“{s.quote}”</span>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[#9e9cb6]">
                    {s.timestamp} · {s.score}/100
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
