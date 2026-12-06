'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  FileWarning,
  Flame,
  Moon,
  Sparkles,
  Trophy,
  Upload,
  Zap,
} from 'lucide-react';
import { compareSubmissions, type SubmissionSummary } from '@ai-wrapped/core';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fmt } from '@/lib/utils';

export function PartyClient({
  submissions,
  initialA,
  initialB,
}: {
  submissions: SubmissionSummary[];
  initialA: string;
  initialB: string;
}) {
  const router = useRouter();
  const [slugA, setSlugA] = useState(initialA);
  const [slugB, setSlugB] = useState(initialB);
  const [copied, setCopied] = useState(false);

  const subA = submissions.find(s => s.slug === slugA) || submissions[0];
  const subB = submissions.find(s => s.slug === slugB) || submissions[1] || submissions[0];
  const cmp = compareSubmissions(subA, subB);

  function updatePair(nextA: string, nextB: string) {
    setSlugA(nextA);
    setSlugB(nextB);
    router.replace(`/party?a=${encodeURIComponent(nextA)}&b=${encodeURIComponent(nextB)}`, { scroll: false });
  }

  function copyDuelLink() {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const maxHour = Math.max(
    ...subA.payload.pro.hourlyPrompts,
    ...subB.payload.pro.hourlyPrompts,
    1
  );

  const buildPolyline = (hours: number[], w: number, h: number) =>
    hours
      .map((v, i) => {
        const x = (i / 23) * w;
        const y = h - (v / maxHour) * (h - 16) - 8;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const rows = [
    {
      label: 'Prompts humanos',
      a: fmt(subA.stats.prompts),
      b: fmt(subB.stats.prompts),
      winA: subA.stats.prompts >= subB.stats.prompts,
    },
    {
      label: 'Pasos de agente',
      a: fmt(subA.stats.steps),
      b: fmt(subB.stats.steps),
      winA: subA.stats.steps >= subB.stats.steps,
    },
    {
      label: 'Autonomía (pasos/prompt)',
      a: `${subA.stats.autonomyRatio}`,
      b: `${subB.stats.autonomyRatio}`,
      winA: subA.stats.autonomyRatio >= subB.stats.autonomyRatio,
    },
    {
      label: 'Hora pico (UTC-4)',
      a: `${String(subA.stats.peakHour).padStart(2, '0')}:00`,
      b: `${String(subB.stats.peakHour).padStart(2, '0')}:00`,
      winA: subA.stats.nightPct >= subB.stats.nightPct,
    },
    {
      label: 'Nocturnidad (18–05h)',
      a: `${subA.stats.nightPct}%`,
      b: `${subB.stats.nightPct}%`,
      winA: subA.stats.nightPct >= subB.stats.nightPct,
    },
    {
      label: 'Ratio palabras IA/Tú',
      a: `${subA.stats.aiHumanRatio}x`,
      b: `${subB.stats.aiHumanRatio}x`,
      winA: subA.stats.aiHumanRatio >= subB.stats.aiHumanRatio,
    },
    {
      label: 'Racha máxima',
      a: `${subA.stats.maxStreak} días`,
      b: `${subB.stats.maxStreak} días`,
      winA: subA.stats.maxStreak >= subB.stats.maxStreak,
    },
    {
      label: 'Eventos de Caos',
      a: fmt(subA.stats.chaosEvents),
      b: fmt(subB.stats.chaosEvents),
      winA: subA.stats.chaosEvents >= subB.stats.chaosEvents,
    },
    {
      label: 'Modelo #1',
      a: subA.stats.topModel,
      b: subB.stats.topModel,
      winA: true,
      neutral: true,
    },
  ];

  return (
    <div className="wrapped-tool editorial-party flex flex-col gap-6">
      <div className="tool-heading flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">Wrapped Party · Comparativa</h1>
          <p className="text-xs font-medium text-[#c2c1d6] sm:text-sm">
            Enfrenta tu Wrapped contra cualquier usuario existente, perfil subido o máquina tuya con 1 clic.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="aura" size="sm">
            <Link href="/upload">
              <Upload />
              <span>Subir el mío</span>
            </Link>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => updatePair(slugB, slugA)}>
            <ArrowLeftRight />
            <span>Intercambiar</span>
          </Button>
          <Button variant="wrapped" size="sm" onClick={copyDuelLink}>
            {copied ? <Check /> : <Copy />}
            <span>{copied ? 'Link copiado' : 'Copiar link Party'}</span>
          </Button>
        </div>
      </div>

      {/* Interactive Roster of Existing Users */}
      <section className="tool-panel flex flex-col gap-2.5 rounded-2xl border border-[#c5c4ff]/20 bg-[#121219] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-white">Usuarios existentes listos para comparar ({submissions.length})</h2>
            <p className="text-[11px] text-[#a5a3bd]">
              Haz clic en «Retar como Lado B» en cualquier perfil existente para medir cómo estás frente a él.
            </p>
          </div>
          <Link href="/investigate" className="inline-flex items-center gap-1 text-xs font-bold text-[#f3b54a] hover:underline">
            <FileWarning className="size-3.5" />
            <span>Ver su peor prompt</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {submissions.map(s => {
            const isA = s.slug === subA.slug;
            const isB = s.slug === subB.slug;
            return (
              <div
                key={s.slug}
                className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                  isA
                    ? 'border-[#c5c4ff]/65 bg-[#1b1a2a]'
                    : isB
                      ? 'border-[#8fd65b]/65 bg-[#15201a]'
                      : 'border-white/10 bg-[#171720] hover:border-[#c5c4ff]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="break-all text-xs font-black text-white">@{s.handle}</span>
                      {s.isDemo ? (
                        <Badge variant="coral">Demo</Badge>
                      ) : s.verifiedMcp ? (
                        <Badge variant="mint">Real</Badge>
                      ) : null}
                      {isA && <Badge variant="lavender">Lado A</Badge>}
                      {isB && <Badge variant="mint">Lado B</Badge>}
                    </div>
                    <div className="break-words text-[11px] font-medium text-[#b4b2cf]">{s.machineLabel}</div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-black text-[#c5c4ff]">{fmt(s.stats.prompts)} p.</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#c2c1d6]">
                  <span>{s.stats.autonomyRatio}x pasos/p</span>
                  <span>Pico {String(s.stats.peakHour).padStart(2, '0')}:00</span>
                  <span>{s.stats.nightPct}% noche</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePair(s.slug, slugB)}
                    className={`flex-1 rounded-full py-1 text-[10.5px] font-extrabold transition-colors ${
                      isA
                        ? 'bg-[#c5c4ff] text-[#121216]'
                        : 'border border-[#c5c4ff]/30 bg-[#1e1d2b] text-[#d9d8f2] hover:bg-[#c5c4ff]/20'
                    }`}
                  >
                    {isA ? 'Activo A' : 'Fijar A'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePair(slugA, s.slug)}
                    className={`flex-1 rounded-full py-1 text-[10.5px] font-extrabold transition-colors ${
                      isB
                        ? 'bg-[#8fd65b] text-[#121216]'
                        : 'border border-[#8fd65b]/30 bg-[#19231c] text-[#cbe9b8] hover:bg-[#8fd65b]/20'
                    }`}
                  >
                    {isB ? 'Activo B' : 'Retar como B'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Side-by-Side Dropdowns */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#c5c4ff]/30 bg-[#141419] p-4">
          <div className="mb-2 flex items-center justify-between">
            <Badge variant="lavender">Lado A</Badge>
            <div className="flex items-center gap-3">
              <Link href={`/investigate?slug=${subA.slug}`} className="font-mono text-[10px] font-bold text-[#f3b54a] hover:underline">
                Peor prompt
              </Link>
              <Link href={`/u/${subA.slug}`} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#c5c4ff] hover:underline">
                Ver tarjetas <ExternalLink className="size-3" />
              </Link>
            </div>
          </div>
          <select
            aria-label="Seleccionar perfil A"
            value={subA.slug}
            onChange={e => updatePair(e.target.value, slugB)}
            className="w-full rounded-xl border border-white/15 bg-[#1c1c23] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#c5c4ff]"
          >
            {submissions.map(s => (
              <option key={s.slug} value={s.slug}>
                @{s.handle} — {s.machineLabel} ({fmt(s.stats.prompts)} p.)
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs font-semibold text-[#c2c1d6]">{subA.archetype}</div>
        </div>

        <div className="rounded-2xl border border-[#8fd65b]/30 bg-[#141419] p-4">
          <div className="mb-2 flex items-center justify-between">
            <Badge variant="mint">Lado B</Badge>
            <div className="flex items-center gap-3">
              <Link href={`/investigate?slug=${subB.slug}`} className="font-mono text-[10px] font-bold text-[#f3b54a] hover:underline">
                Peor prompt
              </Link>
              <Link href={`/u/${subB.slug}`} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#8fd65b] hover:underline">
                Ver tarjetas <ExternalLink className="size-3" />
              </Link>
            </div>
          </div>
          <select
            aria-label="Seleccionar perfil B"
            value={subB.slug}
            onChange={e => updatePair(slugA, e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#1c1c23] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#8fd65b]"
          >
            {submissions.map(s => (
              <option key={s.slug} value={s.slug}>
                @{s.handle} — {s.machineLabel} ({fmt(s.stats.prompts)} p.)
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs font-semibold text-[#c2c1d6]">{subB.archetype}</div>
        </div>
      </div>

      {/* Combined Power Summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>Total combinado</span>
            <Zap className="size-3.5 text-[#c5c4ff]" />
          </div>
          <div className="mt-1 text-xl font-black text-[#c5c4ff]">{fmt(cmp.combined.prompts)}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">prompts entre ambos</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>Pasos totales</span>
            <Trophy className="size-3.5 text-[#8fd65b]" />
          </div>
          <div className="mt-1 text-xl font-black text-[#8fd65b]">{fmt(cmp.combined.steps)}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">ejecuciones IA sumadas</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>Rey nocturno</span>
            <Moon className="size-3.5 text-[#c5c4ff]" />
          </div>
          <div className="mt-1 truncate text-xl font-black text-white">@{cmp.winners.nightOwl}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">mayor actividad tras 18h</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>Sobreviviente Caos</span>
            <Flame className="size-3.5 text-[#f3b54a]" />
          </div>
          <div className="mt-1 truncate text-xl font-black text-[#f3b54a]">@{cmp.winners.chaosSurvivor}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">{fmt(cmp.combined.chaosEvents)} errores combinados</div>
        </div>
      </div>

      {/* Dual 24h Curve Overlay */}
      <div className="rounded-2xl border border-[#c5c4ff]/20 bg-[#141419] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[#c5c4ff]" />
            <h2 className="text-sm font-black text-white">Curva horaria superpuesta (00h – 23h UTC-4)</h2>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#c5c4ff]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#c5c4ff]" />@{subA.handle}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#8fd65b]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8fd65b]" />@{subB.handle}
            </span>
          </div>
        </div>

        <svg viewBox="0 0 600 120" className="h-32 w-full overflow-visible" role="img" aria-label="Comparativa de horario 24h">
          <line x1="0" y1="112" x2="600" y2="112" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#c5c4ff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={buildPolyline(subA.payload.pro.hourlyPrompts, 600, 112)}
          />
          <polyline
            fill="none"
            stroke="#8fd65b"
            strokeWidth="2.8"
            strokeDasharray="6 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={buildPolyline(subB.payload.pro.hourlyPrompts, 600, 112)}
          />
        </svg>
        <div className="mt-1 flex justify-between font-mono text-[10px] text-[#9e9cb6]">
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>23:00</span>
        </div>
      </div>

      {/* Head-to-head Duel Matrix */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141419]">
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#1c1c23] px-4 py-3 text-xs font-black">
          <span className="text-[#c5c4ff]">@{subA.handle}</span>
          <span className="text-center text-[#c2c1d6]">Métrica</span>
          <span className="text-right text-[#8fd65b]">@{subB.handle}</span>
        </div>
        <div className="divide-y divide-dotted divide-white/15">
          {rows.map(r => (
            <div key={r.label} className="grid grid-cols-3 items-center px-4 py-3 text-xs">
              <span className={`font-mono font-extrabold ${!r.neutral && r.winA ? 'text-[#c5c4ff]' : 'text-white'}`}>
                {r.a}
              </span>
              <span className="text-center font-semibold text-[#c2c1d6]">{r.label}</span>
              <span className={`text-right font-mono font-extrabold ${!r.neutral && !r.winA ? 'text-[#8fd65b]' : 'text-white'}`}>
                {r.b}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
