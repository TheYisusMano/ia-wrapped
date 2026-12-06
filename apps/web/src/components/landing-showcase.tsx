'use client';

import { useRef, useState } from 'react';
import { RotateCw, Sparkles, Terminal, Zap } from 'lucide-react';

const HERO_CARDS = [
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
] as const;

export function LandingHeroDeck() {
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
        onClick={() => setActiveIndex(prev => (prev + 1) % HERO_CARDS.length)}
        aria-label="Cambiar tarjeta de muestra en 3D"
      >
        <div className="landing-deck-stack">
          {HERO_CARDS.map((card, idx) => {
            const offset = (idx - activeIndex + HERO_CARDS.length) % HERO_CARDS.length;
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
        {HERO_CARDS.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            className={idx === activeIndex ? 'is-active' : ''}
            aria-label={`Ver tarjeta ${idx + 1}: ${card.title}`}
            aria-pressed={idx === activeIndex}
            onClick={() => setActiveIndex(idx)}
          />
        ))}
        <small aria-hidden="true">
          <RotateCw size={11} /> Haz clic para rotar el mazo
        </small>
      </div>
    </div>
  );
}
