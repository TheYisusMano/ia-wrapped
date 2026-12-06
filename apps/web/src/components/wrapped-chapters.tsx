'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import type { WrappedPayload } from '@ai-wrapped/core';

export const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));

const number = (value: number) => value.toLocaleString('es-ES');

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
  const excerpts = [
    ['El más caótico', investigation?.worst],
    ['El más divertido', investigation?.funniest],
    ['El más inesperado', investigation?.weirdest],
    ['El más impaciente', investigation?.impatient],
  ] as const;

  return (
    <section className="wrapped-chapters" aria-labelledby="chapters-heading">
      <div className="chapter-intro">
        <div>
          <p className="eyebrow">TU CRONOLOGÍA</p>
          <h2 id="chapters-heading" className="section-title">Doce meses, distintos ritmos.</h2>
        </div>
        {Boolean(peak.prompts) && <p>Tu mes más activo fue <strong>{monthLabel(peak.month)}</strong>.</p>}
      </div>
      <div className="chapter-calendar" role="group" aria-label="Seleccionar mes">
        {chapters.map(row => (
          <button key={row.month} type="button" aria-pressed={row.month === chapter.month} aria-controls={detailId}
            aria-label={`${monthLabel(row.month)}: ${row.prompts === undefined ? 'sin desglose' : `${row.prompts} prompts`}`}
            onClick={() => setSelected(row.month)}>
            <span>{monthLabel(row.month).slice(0, 3)}</span>
            <i aria-hidden="true" style={{ transform: `scaleY(${(row.prompts ?? 0) / Math.max(peak.prompts ?? 0, 1)})` }} />
          </button>
        ))}
      </div>
      <div id={detailId}>
        <div key={chapter.month} className="chapter-detail">
          <div aria-live="polite">
            <h3><span className="chapter-index" aria-hidden="true">{chapter.month.slice(-2)} / 12</span>{monthLabel(chapter.month)}</h3>
            {chapter.prompts === undefined ? <p>El archivo no trae desglose para este mes.</p> :
              chapter.prompts === 0 ? <p>No hay prompts registrados en este mes.</p> :
                <p><strong>{number(chapter.prompts)}</strong> prompts · {number(chapter.activeDays)} días activos · {number(chapter.toolCalls)} llamadas a herramientas</p>}
            {!!chapter.prompts && busiestDay && <p>Tu día más intenso fue el {Number(busiestDay.day.slice(-2))}, con {number(busiestDay.count)} {busiestDay.count === 1 ? 'prompt' : 'prompts'}.</p>}
          </div>
          {!!chapter.prompts && <button type="button" className="secondary-action" onClick={() => onShare(chapter.month)}>Crear tarjeta de {monthLabel(chapter.month)} ↗</button>}
        </div>
      </div>
      <h3 className="section-title">Los premios del historial</h3>
      <div className="chapter-awards">
        {longest && <article className="panel"><p>El prompt que parecía un documento</p><strong>{number(longest.words)} palabras</strong><small>{longest.day} · {longest.source}</small></article>}
        <article className="panel"><p>«Hoy también»</p><strong>{number(payload.pro.dateRange.maxStreak)} días seguidos</strong><small>Tu racha con al menos un prompt diario.</small></article>
        {phrase && <article className="panel"><p>El estribillo del año</p><strong>«{phrase.label}»</strong><small>{number(phrase.count)} apariciones en tu historial.</small></article>}
      </div>
      <details className="disclosure">
        <summary>Mejores, peores y más raros</summary>
        {excerpts.some(([, entry]) => entry?.quote) ? excerpts.map(([label, entry]) => entry?.quote && (
          <article key={label} className="prompt-excerpt">
            <h4>{label}</h4><blockquote>{entry.quote}</blockquote>
            {entry.damageReport && <p>{entry.damageReport}</p>}
          </article>
        )) : <p>Este Wrapped contiene métricas sin texto. Con ellas podemos contar cuándo y cuánto usaste la IA, pero no decidir qué prompts fueron mejores o peores.</p>}
        {local && <div className="chapter-notes">
          <p>Anota lo que pasó. Estas notas se quedan en esta vista.</p>
          <label>
            <span className="field-label">Mi mejor prompt</span>
            <textarea className="field" rows={2} maxLength={500} placeholder="¿Cuál te desbloqueó y qué conseguiste?" />
          </label>
          <label>
            <span className="field-label">Mi peor prompt</span>
            <textarea className="field" rows={2} maxLength={500} placeholder="¿Qué pediste y qué salió de ahí?" />
          </label>
        </div>}
        <Link className="text-action" href="/investigate">Abrir el análisis de prompts ↗</Link>
        <p>Las tarjetas de esta página incluyen métricas. Tus notas y citas quedan fuera.</p>
      </details>
    </section>
  );
}
