'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import type { WrappedPayload } from '@ai-wrapped/core';
import { useI18n } from '@/components/i18n-provider';
import { fmtNumber, pick, type Locale } from '@/lib/i18n';

export const monthLabel = (month: string, locale: Locale = 'es') =>
  new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es', {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));

export function getChapters(payload: WrappedPayload, year: number) {
  const months = new Map(payload.pro.monthlySummary
    .filter(row => row.month.startsWith(`${year}-`) && /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month))
    .map(row => [row.month, row]));
  const indexed = new Map<string, { prompts: number; toolCalls: number; days: Set<string> }>();
  for (const event of payload.eventIndex ?? []) {
    const month = event.day.slice(0, 7);
    if (!month.startsWith(`${year}-`)) continue;
    const row = indexed.get(month) ?? { prompts: 0, toolCalls: 0, days: new Set<string>() };
    if (event.kind === 'user') {
      row.prompts++;
      row.days.add(event.day);
    }
    if (event.kind === 'tool') row.toolCalls++;
    indexed.set(month, row);
  }

  return Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}`;
    const summary = months.get(month);
    const events = indexed.get(month);
    const indexedYear = Boolean(payload.eventIndex?.length);
    return {
      month,
      prompts: summary?.prompts ?? events?.prompts ?? (indexedYear ? 0 : undefined),
      activeDays: summary?.activeDays ?? events?.days.size ?? 0,
      toolCalls: summary?.toolCalls ?? events?.toolCalls ?? 0,
    };
  });
}

export type Chapter = ReturnType<typeof getChapters>[number];

export function WrappedChapters({ payload, chapters, local, onShare }: {
  payload: WrappedPayload;
  chapters: Chapter[];
  local: boolean;
  onShare: (month: string) => void;
}) {
  const { locale } = useI18n();
  const number = (value: number) => fmtNumber(value, locale);
  const peak = chapters.reduce((best, month) => (month.prompts ?? -1) > (best.prompts ?? -1) ? month : best);
  const [selected, setSelected] = useState(peak.month);
  const detailId = useId();
  const chapter = chapters.find(row => row.month === selected) ?? peak;
  const investigation = payload.chaos?.promptInvestigation;
  const { longest, peakDays } = useMemo(() => {
    const counts = new Map<string, number>();
    const peakDays = new Map<string, { day: string; count: number }>();
    let longest: NonNullable<WrappedPayload['eventIndex']>[number] | undefined;
    for (const event of payload.eventIndex ?? []) {
      if (event.kind !== 'user') continue;
      if (event.words > (longest?.words ?? 0)) longest = event;
      const count = (counts.get(event.day) ?? 0) + 1;
      counts.set(event.day, count);
      const month = event.day.slice(0, 7);
      if (count > (peakDays.get(month)?.count ?? 0)) peakDays.set(month, { day: event.day, count });
    }
    return { longest, peakDays };
  }, [payload.eventIndex]);
  const busiestDay = peakDays.get(chapter.month);
  const phrase = payload.chaos?.catchphrases[0];
  const copy = pick(locale, {
    es: {
      eyebrow: 'TU CRONOLOGÍA',
      title: 'Doce meses, distintos ritmos.',
      peakPrefix: 'Tu mes más activo fue',
      selectMonth: 'Seleccionar mes',
      noBreakdownAria: 'sin desglose',
      noBreakdown: 'El archivo no trae desglose para este mes.',
      noPrompts: 'No hay prompts registrados en este mes.',
      activeDays: 'días activos',
      toolCalls: 'llamadas a herramientas',
      busiestDay: (day: number, count: number) =>
        `Tu día más intenso fue el ${day}, con ${number(count)} ${count === 1 ? 'prompt' : 'prompts'}.`,
      shareMonth: (m: string) => `Crear tarjeta de ${m} ↗`,
      awardsTitle: 'Los premios del historial',
      awardLongestTitle: 'El prompt que parecía un documento',
      wordsUnit: 'palabras',
      awardStreakQuote: '«Hoy también»',
      streakUnit: 'días seguidos',
      streakHelp: 'Tu racha con al menos un prompt diario.',
      awardPhraseTitle: 'El estribillo del año',
      phraseAppearances: (count: number) => `${number(count)} apariciones en tu historial.`,
      disclosureSummary: 'Mejores, peores y más raros',
      excerpts: {
        worst: 'El más caótico',
        funniest: 'El más divertido',
        weirdest: 'El más inesperado',
        impatient: 'El más impaciente',
      },
      noTextNote:
        'Este Wrapped contiene métricas sin texto. Con ellas podemos contar cuándo y cuánto usaste la IA, pero no decidir qué prompts fueron mejores o peores.',
      localNotesPrompt: 'Anota lo que pasó. Estas notas se quedan en esta vista.',
      bestPromptLabel: 'Mi mejor prompt',
      bestPromptPlaceholder: '¿Cuál te desbloqueó y qué conseguiste?',
      worstPromptLabel: 'Mi peor prompt',
      worstPromptPlaceholder: '¿Qué pediste y qué salió de ahí?',
      openInvestigate: 'Abrir el análisis de prompts ↗',
      notesDisclaimer: 'Las tarjetas de esta página incluyen métricas. Tus notas y citas quedan fuera.',
    },
    en: {
      eyebrow: 'YOUR TIMELINE',
      title: 'Twelve months, different rhythms.',
      peakPrefix: 'Your busiest month was',
      selectMonth: 'Select month',
      noBreakdownAria: 'no breakdown',
      noBreakdown: 'This file does not include a breakdown for this month.',
      noPrompts: 'No prompts recorded in this month.',
      activeDays: 'active days',
      toolCalls: 'tool calls',
      busiestDay: (day: number, count: number) =>
        `Your busiest day was the ${day}, with ${number(count)} ${count === 1 ? 'prompt' : 'prompts'}.`,
      shareMonth: (m: string) => `Create card for ${m} ↗`,
      awardsTitle: 'History awards',
      awardLongestTitle: 'The prompt that looked like an essay',
      wordsUnit: 'words',
      awardStreakQuote: '"Back again today"',
      streakUnit: 'days in a row',
      streakHelp: 'Your streak with at least one prompt per day.',
      awardPhraseTitle: 'Catchphrase of the year',
      phraseAppearances: (count: number) => `${number(count)} appearances in your history.`,
      disclosureSummary: 'Best, worst, and weirdest',
      excerpts: {
        worst: 'Most chaotic',
        funniest: 'Funniest',
        weirdest: 'Most unexpected',
        impatient: 'Most impatient',
      },
      noTextNote:
        'This Wrapped contains zero-text metrics. They tell us when and how much you used AI, but not which individual prompts were best or worst.',
      localNotesPrompt: 'Jot down what happened. These notes stay local in this view.',
      bestPromptLabel: 'My best prompt',
      bestPromptPlaceholder: 'Which prompt unlocked you and what did you ship?',
      worstPromptLabel: 'My worst prompt',
      worstPromptPlaceholder: 'What did you ask for and how did it go sideways?',
      openInvestigate: 'Open prompt forensics ↗',
      notesDisclaimer: 'Cards on this page include metrics only. Your notes and quotes stay out.',
    },
    pt: {
      eyebrow: 'SUA CRONOLOGIA',
      title: 'Doze meses, ritmos diferentes.',
      peakPrefix: 'Seu mês mais ativo foi',
      selectMonth: 'Selecionar mês',
      noBreakdownAria: 'sem detalhamento',
      noBreakdown: 'Este arquivo não traz detalhamento para este mês.',
      noPrompts: 'Nenhum prompt registrado neste mês.',
      activeDays: 'dias ativos',
      toolCalls: 'chamadas de ferramentas',
      busiestDay: (day: number, count: number) =>
        `Seu dia mais intenso foi dia ${day}, com ${number(count)} ${count === 1 ? 'prompt' : 'prompts'}.`,
      shareMonth: (m: string) => `Criar card de ${m} ↗`,
      awardsTitle: 'Os prêmios do histórico',
      awardLongestTitle: 'O prompt que parecia um documento',
      wordsUnit: 'palavras',
      awardStreakQuote: '«Hoje também»',
      streakUnit: 'dias seguidos',
      streakHelp: 'Sua sequência com pelo menos um prompt por dia.',
      awardPhraseTitle: 'O refrão do ano',
      phraseAppearances: (count: number) => `${number(count)} aparições no seu histórico.`,
      disclosureSummary: 'Melhores, piores e mais bizarros',
      excerpts: {
        worst: 'Mais caótico',
        funniest: 'Mais engraçado',
        weirdest: 'Mais inesperado',
        impatient: 'Mais impaciente',
      },
      noTextNote:
        'Este Wrapped contém métricas sem texto. Com elas contamos quando e quanto você usou a IA, mas não quais prompts foram melhores ou piores.',
      localNotesPrompt: 'Anote o que aconteceu. Estas notas ficam apenas nesta visualização.',
      bestPromptLabel: 'Meu melhor prompt',
      bestPromptPlaceholder: 'Qual destravou o trabalho e o que você entregou?',
      worstPromptLabel: 'Meu pior prompt',
      worstPromptPlaceholder: 'O que você pediu e como deu ruim?',
      openInvestigate: 'Abrir análise de prompts ↗',
      notesDisclaimer: 'Os cards desta página incluem apenas métricas. Suas notas e citações ficam de fora.',
    },
  });

  const excerpts = [
    [copy.excerpts.worst, investigation?.worst],
    [copy.excerpts.funniest, investigation?.funniest],
    [copy.excerpts.weirdest, investigation?.weirdest],
    [copy.excerpts.impatient, investigation?.impatient],
  ] as const;

  return (
    <section className="wrapped-chapters" aria-labelledby="chapters-heading">
      <div className="chapter-intro">
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2 id="chapters-heading" className="section-title">{copy.title}</h2>
        </div>
        {Boolean(peak.prompts) && <p>{copy.peakPrefix} <strong>{monthLabel(peak.month, locale)}</strong>.</p>}
      </div>
      <div className="chapter-calendar" role="group" aria-label={copy.selectMonth}>
        {chapters.map(row => (
          <button key={row.month} type="button" aria-pressed={row.month === chapter.month} aria-controls={detailId}
            aria-label={`${monthLabel(row.month, locale)}: ${row.prompts === undefined ? copy.noBreakdownAria : `${row.prompts} prompts`}`}
            onClick={() => setSelected(row.month)}>
            <span>{monthLabel(row.month, locale).slice(0, 3)}</span>
            <i aria-hidden="true" style={{ transform: `scaleY(${(row.prompts ?? 0) / Math.max(peak.prompts ?? 0, 1)})` }} />
          </button>
        ))}
      </div>
      <div id={detailId}>
        <div key={chapter.month} className="chapter-detail">
          <div aria-live="polite">
            <h3><span className="chapter-index" aria-hidden="true">{chapter.month.slice(-2)} / 12</span>{monthLabel(chapter.month, locale)}</h3>
            {chapter.prompts === undefined ? <p>{copy.noBreakdown}</p> :
              chapter.prompts === 0 ? <p>{copy.noPrompts}</p> :
                <p><strong>{number(chapter.prompts)}</strong> prompts · {number(chapter.activeDays)} {copy.activeDays} · {number(chapter.toolCalls)} {copy.toolCalls}</p>}
            {!!chapter.prompts && busiestDay && <p>{copy.busiestDay(Number(busiestDay.day.slice(-2)), busiestDay.count)}</p>}
          </div>
          {!!chapter.prompts && <button type="button" className="secondary-action" onClick={() => onShare(chapter.month)}>{copy.shareMonth(monthLabel(chapter.month, locale))}</button>}
        </div>
      </div>
      <h3 className="section-title">{copy.awardsTitle}</h3>
      <div className="chapter-awards">
        {longest && <article className="panel"><p>{copy.awardLongestTitle}</p><strong>{number(longest.words)} {copy.wordsUnit}</strong><small>{longest.day} · {longest.source}</small></article>}
        <article className="panel"><p>{copy.awardStreakQuote}</p><strong>{number(payload.pro.dateRange.maxStreak)} {copy.streakUnit}</strong><small>{copy.streakHelp}</small></article>
        {phrase && <article className="panel"><p>{copy.awardPhraseTitle}</p><strong>«{phrase.label}»</strong><small>{copy.phraseAppearances(phrase.count)}</small></article>}
      </div>
      <details className="disclosure">
        <summary>{copy.disclosureSummary}</summary>
        {excerpts.some(([, entry]) => entry?.quote) ? excerpts.map(([label, entry]) => entry?.quote && (
          <article key={label} className="prompt-excerpt">
            <h4>{label}</h4><blockquote>{entry.quote}</blockquote>
            {entry.damageReport && <p>{entry.damageReport}</p>}
          </article>
        )) : <p>{copy.noTextNote}</p>}
        {local && <div className="chapter-notes">
          <p>{copy.localNotesPrompt}</p>
          <label>
            <span className="field-label">{copy.bestPromptLabel}</span>
            <textarea className="field" rows={2} maxLength={500} placeholder={copy.bestPromptPlaceholder} />
          </label>
          <label>
            <span className="field-label">{copy.worstPromptLabel}</span>
            <textarea className="field" rows={2} maxLength={500} placeholder={copy.worstPromptPlaceholder} />
          </label>
        </div>}
        <Link className="text-action" href="/investigate">{copy.openInvestigate}</Link>
        <p>{copy.notesDisclaimer}</p>
      </details>
    </section>
  );
}
