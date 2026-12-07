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
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fmtNumber, pick, translateArchetype } from '@/lib/i18n';

export function PartyClient({
  submissions,
  initialA,
  initialB,
}: {
  submissions: SubmissionSummary[];
  initialA: string;
  initialB: string;
}) {
  const { locale } = useI18n();
  const fmt = (n: number) => fmtNumber(n, locale);
  const router = useRouter();
  const [slugA, setSlugA] = useState(initialA);
  const [slugB, setSlugB] = useState(initialB);
  const [copied, setCopied] = useState(false);

  const subA = submissions.find(s => s.slug === slugA) || submissions[0];
  const subB = submissions.find(s => s.slug === slugB) || submissions[1] || submissions[0];
  const cmp = compareSubmissions(subA, subB);

  const copy = pick(locale, {
    es: {
      title: 'Wrapped Party · Comparativa',
      subtitle: 'Enfrenta tu Wrapped contra cualquier usuario existente, perfil subido o máquina tuya con 1 clic.',
      uploadMine: 'Subir el mío',
      swap: 'Intercambiar',
      linkCopied: 'Link copiado',
      copyLink: 'Copiar link Party',
      rosterHeading: (count: number) => `Usuarios existentes listos para comparar (${count})`,
      rosterSub: 'Haz clic en «Retar como Lado B» en cualquier perfil existente para medir cómo estás frente a él.',
      worstPromptLink: 'Ver su peor prompt',
      demoBadge: 'Demo',
      realBadge: 'Real',
      sideA: 'Lado A',
      sideB: 'Lado B',
      stepsPerPrompt: 'pasos/p',
      peakPrefix: 'Pico',
      nightWord: 'noche',
      activeA: 'Activo A',
      setA: 'Fijar A',
      activeB: 'Activo B',
      challengeB: 'Retar como B',
      worstPromptShort: 'Peor prompt',
      viewCards: 'Ver tarjetas',
      selectA: 'Seleccionar perfil A',
      selectB: 'Seleccionar perfil B',
      promptsShort: 'p.',
      combinedTotal: 'Total combinado',
      promptsBetweenBoth: 'prompts entre ambos',
      totalSteps: 'Pasos totales',
      aiExecsSummed: 'ejecuciones IA sumadas',
      nightKing: 'Rey nocturno',
      nightKingSub: 'mayor actividad tras 18h',
      chaosSurvivor: 'Sobreviviente Caos',
      combinedErrors: (count: number) => `${fmt(count)} errores combinados`,
      chartTitle: 'Curva horaria superpuesta (00h – 23h)',
      chartAria: 'Comparativa de horario 24h',
      metricHeader: 'Métrica',
      rows: {
        prompts: 'Prompts humanos',
        steps: 'Pasos de agente',
        autonomy: 'Autonomía (pasos/prompt)',
        peakHour: 'Hora pico',
        night: 'Nocturnidad (18–05h)',
        ratio: 'Ratio palabras IA/Tú',
        streak: 'Racha máxima',
        chaos: 'Eventos de Caos',
        model: 'Modelo #1',
      },
      days: 'días',
    },
    en: {
      title: 'Wrapped Party · Head-to-Head',
      subtitle: 'Face off your Wrapped against any existing user, shared profile, or another machine of yours in 1 click.',
      uploadMine: 'Upload mine',
      swap: 'Swap',
      linkCopied: 'Link copied',
      copyLink: 'Copy Party link',
      rosterHeading: (count: number) => `Existing profiles ready to compare (${count})`,
      rosterSub: 'Click “Challenge as Side B” on any existing profile to see how your stats stack up.',
      worstPromptLink: 'Inspect worst prompt',
      demoBadge: 'Demo',
      realBadge: 'Real',
      sideA: 'Side A',
      sideB: 'Side B',
      stepsPerPrompt: 'steps/p',
      peakPrefix: 'Peak',
      nightWord: 'night',
      activeA: 'Active A',
      setA: 'Set as A',
      activeB: 'Active B',
      challengeB: 'Challenge as B',
      worstPromptShort: 'Worst prompt',
      viewCards: 'View cards',
      selectA: 'Select profile A',
      selectB: 'Select profile B',
      promptsShort: 'p.',
      combinedTotal: 'Combined total',
      promptsBetweenBoth: 'prompts between both',
      totalSteps: 'Total steps',
      aiExecsSummed: 'combined AI executions',
      nightKing: 'Night owl',
      nightKingSub: 'highest activity after 6 PM',
      chaosSurvivor: 'Chaos Survivor',
      combinedErrors: (count: number) => `${fmt(count)} combined errors`,
      chartTitle: '24-Hour Overlaid Activity Curve (00h – 23h)',
      chartAria: '24-hour activity comparison chart',
      metricHeader: 'Metric',
      rows: {
        prompts: 'Human prompts',
        steps: 'Agent steps',
        autonomy: 'Autonomy (steps/prompt)',
        peakHour: 'Peak hour',
        night: 'Night shift (6 PM–5 AM)',
        ratio: 'AI/Human word ratio',
        streak: 'Longest streak',
        chaos: 'Chaos events',
        model: 'Top model',
      },
      days: 'days',
    },
    pt: {
      title: 'Wrapped Party · Comparativa',
      subtitle: 'Coloque seu Wrapped frente a frente com qualquer usuário existente, perfil enviado ou outra máquina sua em 1 clique.',
      uploadMine: 'Enviar o meu',
      swap: 'Trocar lados',
      linkCopied: 'Link copiado',
      copyLink: 'Copiar link Party',
      rosterHeading: (count: number) => `Perfis existentes prontos para comparar (${count})`,
      rosterSub: 'Clique em «Desafiar como Lado B» em qualquer perfil existente para medir como você se sai contra ele.',
      worstPromptLink: 'Ver pior prompt',
      demoBadge: 'Demo',
      realBadge: 'Real',
      sideA: 'Lado A',
      sideB: 'Lado B',
      stepsPerPrompt: 'etapas/p',
      peakPrefix: 'Pico',
      nightWord: 'noite',
      activeA: 'Ativo A',
      setA: 'Definir A',
      activeB: 'Ativo B',
      challengeB: 'Desafiar como B',
      worstPromptShort: 'Pior prompt',
      viewCards: 'Ver cards',
      selectA: 'Selecionar perfil A',
      selectB: 'Selecionar perfil B',
      promptsShort: 'p.',
      combinedTotal: 'Total combinado',
      promptsBetweenBoth: 'prompts somados',
      totalSteps: 'Etapas totais',
      aiExecsSummed: 'execuções de IA somadas',
      nightKing: 'Rei da madrugada',
      nightKingSub: 'maior atividade após 18h',
      chaosSurvivor: 'Sobrevivente do Caos',
      combinedErrors: (count: number) => `${fmt(count)} erros combinados`,
      chartTitle: 'Curva horária sobreposta (00h – 23h)',
      chartAria: 'Comparativo de atividade em 24h',
      metricHeader: 'Métrica',
      rows: {
        prompts: 'Prompts humanos',
        steps: 'Etapas de agente',
        autonomy: 'Autonomia (etapas/prompt)',
        peakHour: 'Hora de pico',
        night: 'Atividade noturna (18–05h)',
        ratio: 'Proporção palavras IA/Você',
        streak: 'Maior sequência',
        chaos: 'Eventos de Caos',
        model: 'Modelo #1',
      },
      days: 'dias',
    },
  });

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
      label: copy.rows.prompts,
      a: fmt(subA.stats.prompts),
      b: fmt(subB.stats.prompts),
      winA: subA.stats.prompts >= subB.stats.prompts,
    },
    {
      label: copy.rows.steps,
      a: fmt(subA.stats.steps),
      b: fmt(subB.stats.steps),
      winA: subA.stats.steps >= subB.stats.steps,
    },
    {
      label: copy.rows.autonomy,
      a: `${subA.stats.autonomyRatio}`,
      b: `${subB.stats.autonomyRatio}`,
      winA: subA.stats.autonomyRatio >= subB.stats.autonomyRatio,
    },
    {
      label: copy.rows.peakHour,
      a: `${String(subA.stats.peakHour).padStart(2, '0')}:00`,
      b: `${String(subB.stats.peakHour).padStart(2, '0')}:00`,
      winA: subA.stats.nightPct >= subB.stats.nightPct,
    },
    {
      label: copy.rows.night,
      a: `${subA.stats.nightPct}%`,
      b: `${subB.stats.nightPct}%`,
      winA: subA.stats.nightPct >= subB.stats.nightPct,
    },
    {
      label: copy.rows.ratio,
      a: `${subA.stats.aiHumanRatio}x`,
      b: `${subB.stats.aiHumanRatio}x`,
      winA: subA.stats.aiHumanRatio >= subB.stats.aiHumanRatio,
    },
    {
      label: copy.rows.streak,
      a: `${subA.stats.maxStreak} ${copy.days}`,
      b: `${subB.stats.maxStreak} ${copy.days}`,
      winA: subA.stats.maxStreak >= subB.stats.maxStreak,
    },
    {
      label: copy.rows.chaos,
      a: fmt(subA.stats.chaosEvents),
      b: fmt(subB.stats.chaosEvents),
      winA: subA.stats.chaosEvents >= subB.stats.chaosEvents,
    },
    {
      label: copy.rows.model,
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
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{copy.title}</h1>
          <p className="text-xs font-medium text-[#c2c1d6] sm:text-sm">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="aura" size="sm">
            <Link href="/upload">
              <Upload />
              <span>{copy.uploadMine}</span>
            </Link>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => updatePair(slugB, slugA)}>
            <ArrowLeftRight />
            <span>{copy.swap}</span>
          </Button>
          <Button variant="wrapped" size="sm" onClick={copyDuelLink}>
            {copied ? <Check /> : <Copy />}
            <span>{copied ? copy.linkCopied : copy.copyLink}</span>
          </Button>
        </div>
      </div>

      {/* Interactive Roster of Existing Users */}
      <section className="tool-panel flex flex-col gap-2.5 rounded-2xl border border-[#c5c4ff]/20 bg-[#121219] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-white">{copy.rosterHeading(submissions.length)}</h2>
            <p className="text-[11px] text-[#a5a3bd]">{copy.rosterSub}</p>
          </div>
          <Link href="/investigate" className="inline-flex items-center gap-1 text-xs font-bold text-[#f3b54a] hover:underline">
            <FileWarning className="size-3.5" />
            <span>{copy.worstPromptLink}</span>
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
                        <Badge variant="coral">{copy.demoBadge}</Badge>
                      ) : s.verifiedMcp ? (
                        <Badge variant="mint">{copy.realBadge}</Badge>
                      ) : null}
                      {isA && <Badge variant="lavender">{copy.sideA}</Badge>}
                      {isB && <Badge variant="mint">{copy.sideB}</Badge>}
                    </div>
                    <div className="break-words text-[11px] font-medium text-[#b4b2cf]">{s.machineLabel}</div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-black text-[#c5c4ff]">{fmt(s.stats.prompts)} {copy.promptsShort}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#c2c1d6]">
                  <span>{s.stats.autonomyRatio}x {copy.stepsPerPrompt}</span>
                  <span>{copy.peakPrefix} {String(s.stats.peakHour).padStart(2, '0')}:00</span>
                  <span>{s.stats.nightPct}% {copy.nightWord}</span>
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
                    {isA ? copy.activeA : copy.setA}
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
                    {isB ? copy.activeB : copy.challengeB}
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
            <Badge variant="lavender">{copy.sideA}</Badge>
            <div className="flex items-center gap-3">
              <Link href={`/investigate?slug=${subA.slug}`} className="font-mono text-[10px] font-bold text-[#f3b54a] hover:underline">
                {copy.worstPromptShort}
              </Link>
              <Link href={`/u/${subA.slug}`} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#c5c4ff] hover:underline">
                {copy.viewCards} <ExternalLink className="size-3" />
              </Link>
            </div>
          </div>
          <select
            aria-label={copy.selectA}
            value={subA.slug}
            onChange={e => updatePair(e.target.value, slugB)}
            className="w-full rounded-xl border border-white/15 bg-[#1c1c23] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#c5c4ff]"
          >
            {submissions.map(s => (
              <option key={s.slug} value={s.slug}>
                @{s.handle} — {s.machineLabel} ({fmt(s.stats.prompts)} {copy.promptsShort})
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs font-semibold text-[#c2c1d6]">{translateArchetype(subA.archetype, locale)}</div>
        </div>

        <div className="rounded-2xl border border-[#8fd65b]/30 bg-[#141419] p-4">
          <div className="mb-2 flex items-center justify-between">
            <Badge variant="mint">{copy.sideB}</Badge>
            <div className="flex items-center gap-3">
              <Link href={`/investigate?slug=${subB.slug}`} className="font-mono text-[10px] font-bold text-[#f3b54a] hover:underline">
                {copy.worstPromptShort}
              </Link>
              <Link href={`/u/${subB.slug}`} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#8fd65b] hover:underline">
                {copy.viewCards} <ExternalLink className="size-3" />
              </Link>
            </div>
          </div>
          <select
            aria-label={copy.selectB}
            value={subB.slug}
            onChange={e => updatePair(slugA, e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#1c1c23] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#8fd65b]"
          >
            {submissions.map(s => (
              <option key={s.slug} value={s.slug}>
                @{s.handle} — {s.machineLabel} ({fmt(s.stats.prompts)} {copy.promptsShort})
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs font-semibold text-[#c2c1d6]">{translateArchetype(subB.archetype, locale)}</div>
        </div>
      </div>

      {/* Combined Power Summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>{copy.combinedTotal}</span>
            <Zap className="size-3.5 text-[#c5c4ff]" />
          </div>
          <div className="mt-1 text-xl font-black text-[#c5c4ff]">{fmt(cmp.combined.prompts)}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">{copy.promptsBetweenBoth}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>{copy.totalSteps}</span>
            <Trophy className="size-3.5 text-[#8fd65b]" />
          </div>
          <div className="mt-1 text-xl font-black text-[#8fd65b]">{fmt(cmp.combined.steps)}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">{copy.aiExecsSummed}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>{copy.nightKing}</span>
            <Moon className="size-3.5 text-[#c5c4ff]" />
          </div>
          <div className="mt-1 truncate text-xl font-black text-white">@{cmp.winners.nightOwl}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">{copy.nightKingSub}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#17171c] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#c2c1d6]">
            <span>{copy.chaosSurvivor}</span>
            <Flame className="size-3.5 text-[#f3b54a]" />
          </div>
          <div className="mt-1 truncate text-xl font-black text-[#f3b54a]">@{cmp.winners.chaosSurvivor}</div>
          <div className="text-[10.5px] text-[#c2c1d6]">{copy.combinedErrors(cmp.combined.chaosEvents)}</div>
        </div>
      </div>

      {/* Dual 24h Curve Overlay */}
      <div className="rounded-2xl border border-[#c5c4ff]/20 bg-[#141419] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[#c5c4ff]" />
            <h2 className="text-sm font-black text-white">{copy.chartTitle}</h2>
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

        <svg viewBox="0 0 600 120" className="h-32 w-full overflow-visible" role="img" aria-label={copy.chartAria}>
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
          <span className="text-center text-[#c2c1d6]">{copy.metricHeader}</span>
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