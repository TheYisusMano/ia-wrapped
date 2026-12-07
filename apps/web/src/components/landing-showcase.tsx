'use client';

import { useRef, useState } from 'react';
import { RotateCw, Sparkles, Terminal, Zap } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { pick } from '@/lib/i18n';

const HERO_CARDS = {
  es: [
    {
      id: 'night',
      theme: 'lavender',
      tag: 'TU PERSONALIDAD · 2026',
      stat: '1,420',
      unit: 'prompts humanos',
      title: 'Arquitecto de medianoche',
      detail: '47% de tus sesiones ocurrieron entre las 22:00 y las 04:00.',
      bars: [18, 32, 44, 70, 92, 100, 84, 56, 30, 22, 40, 66],
    },
    {
      id: 'bug',
      theme: 'orange',
      tag: 'ESCENA POSCRÉDITOS',
      stat: '19×',
      unit: '«sigue» en el chat',
      title: 'Otra vez el mismo bug',
      detail: 'Dos horas de logs para descubrir que faltaba reiniciar el worker.',
      bars: [65, 25, 80, 95, 40, 100, 72, 55, 88, 35, 60, 48],
    },
    {
      id: 'ship',
      theme: 'lime',
      tag: 'DEL PROMPT AL COMMIT',
      stat: '42d',
      unit: 'racha imparable',
      title: 'Del prompt al commit',
      detail: '6 fuentes locales unificadas sin subir ni una línea de código.',
      bars: [30, 45, 52, 68, 74, 82, 90, 86, 95, 92, 100, 98],
    },
  ],
  en: [
    {
      id: 'night',
      theme: 'lavender',
      tag: 'YOUR PERSONALITY · 2026',
      stat: '1,420',
      unit: 'human prompts',
      title: 'Midnight architect',
      detail: '47% of your sessions happened between 10:00 PM and 4:00 AM.',
      bars: [18, 32, 44, 70, 92, 100, 84, 56, 30, 22, 40, 66],
    },
    {
      id: 'bug',
      theme: 'orange',
      tag: 'POST-CREDITS SCENE',
      stat: '19×',
      unit: '"keep going" in chat',
      title: 'Same bug all over again',
      detail: 'Two hours reading logs only to discover the worker just needed a restart.',
      bars: [65, 25, 80, 95, 40, 100, 72, 55, 88, 35, 60, 48],
    },
    {
      id: 'ship',
      theme: 'lime',
      tag: 'FROM PROMPT TO COMMIT',
      stat: '42d',
      unit: 'unstoppable streak',
      title: 'From prompt to commit',
      detail: '6 local sources unified without uploading a single line of code.',
      bars: [30, 45, 52, 68, 74, 82, 90, 86, 95, 92, 100, 98],
    },
  ],
  pt: [
    {
      id: 'night',
      theme: 'lavender',
      tag: 'SUA PERSONALIDADE · 2026',
      stat: '1,420',
      unit: 'prompts humanos',
      title: 'Arquiteto da meia-noite',
      detail: '47% das suas sessões aconteceram entre 22h e 04h.',
      bars: [18, 32, 44, 70, 92, 100, 84, 56, 30, 22, 40, 66],
    },
    {
      id: 'bug',
      theme: 'orange',
      tag: 'CENA PÓS-CRÉDITOS',
      stat: '19×',
      unit: '"continua" no chat',
      title: 'O mesmo bug de novo',
      detail: 'Duas horas lendo logs só para descobrir que faltava reiniciar o worker.',
      bars: [65, 25, 80, 95, 40, 100, 72, 55, 88, 35, 60, 48],
    },
    {
      id: 'ship',
      theme: 'lime',
      tag: 'DO PROMPT AO COMMIT',
      stat: '42d',
      unit: 'sequência imparável',
      title: 'Do prompt ao commit',
      detail: '6 fontes locais unificadas sem enviar uma única linha de código.',
      bars: [30, 45, 52, 68, 74, 82, 90, 86, 95, 92, 100, 98],
    },
  ],
} as const;

export function LandingHeroDeck() {
  const { locale } = useI18n();
  const cards = HERO_CARDS[locale];
  const copy = pick(locale, {
    es: {
      rotateAria: 'Cambiar tarjeta de muestra en 3D',
      viewCard: (idx: number, title: string) => `Ver tarjeta ${idx + 1}: ${title}`,
      hint: 'Haz clic para rotar el mazo',
    },
    en: {
      rotateAria: 'Switch 3D sample card',
      viewCard: (idx: number, title: string) => `View card ${idx + 1}: ${title}`,
      hint: 'Click to rotate deck',
    },
    pt: {
      rotateAria: 'Trocar card de exemplo em 3D',
      viewCard: (idx: number, title: string) => `Ver card ${idx + 1}: ${title}`,
      hint: 'Clique para girar o baralho',
    },
  });
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    stageRef.current.style.setProperty('--rx', `${((0.5 - py) * 18).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--ry', `${((px - 0.5) * 22).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--gx', `${Math.round(px * 100)}%`);
    stageRef.current.style.setProperty('--gy', `${Math.round(py * 100)}%`);
  }

  function handlePointerLeave() {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--rx', '0deg');
    stageRef.current.style.setProperty('--ry', '0deg');
    stageRef.current.style.setProperty('--gx', '50%');
    stageRef.current.style.setProperty('--gy', '25%');
  }

  return (
    <div
      ref={stageRef}
      className="landing-deck-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="landing-deck-aurora" aria-hidden="true" />
      <div className="landing-deck-orbit" aria-hidden="true" />
      <button
        type="button"
        className="landing-deck-trigger"
        onClick={() => setActiveIndex(prev => (prev + 1) % cards.length)}
        aria-label={copy.rotateAria}
      >
        <div className="landing-deck-stack">
          {cards.map((card, idx) => {
            const offset = (idx - activeIndex + cards.length) % cards.length;
            const roleClass = offset === 0 ? 'is-front' : offset === 1 ? 'is-mid' : 'is-back';
            return (
              <article key={card.id} className={`landing-3d-card theme-${card.theme} ${roleClass}`}>
                <div className="landing-3d-glare" aria-hidden="true" />
                <div className="landing-3d-top">
                  <span>{card.tag}</span>
                  {card.id === 'bug' ? (
                    <Terminal size={14} aria-hidden="true" />
                  ) : card.id === 'ship' ? (
                    <Zap size={14} aria-hidden="true" />
                  ) : (
                    <Sparkles size={14} aria-hidden="true" />
                  )}
                </div>
                <div className="landing-3d-metric">
                  <strong>{card.stat}</strong>
                  <small>{card.unit}</small>
                </div>
                <div className="landing-3d-bars" aria-hidden="true">
                  {card.bars.map((h, i) => (
                    <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 75}ms` }} />
                  ))}
                </div>
                <div className="landing-3d-copy">
                  <h3>{card.title}</h3>
                  <p>{card.detail}</p>
                </div>
                <div className="landing-3d-foot">
                  <span>DEV//REWIND · 2026</span>
                  <span>0{idx + 1}/03</span>
                </div>
              </article>
            );
          })}
        </div>
      </button>
      <div className="landing-deck-dots">
        {cards.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            className={idx === activeIndex ? 'is-active' : ''}
            aria-label={copy.viewCard(idx, card.title)}
            aria-pressed={idx === activeIndex}
            onClick={() => setActiveIndex(idx)}
          />
        ))}
        <small aria-hidden="true">
          <RotateCw size={11} /> {copy.hint}
        </small>
      </div>
    </div>
  );
}
