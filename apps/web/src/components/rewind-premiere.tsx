'use client';

import { useRef } from 'react';
import { Layers3 } from 'lucide-react';

export function HeroEditionCard({ year = 2026 }: { year?: number }) {
  const stageRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    stageRef.current.style.setProperty('--rx', `${((0.5 - py) * 16).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--ry', `${((px - 0.5) * 20).toFixed(2)}deg`);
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
      className="premiere-stage is-interactive is-static-card"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <div className="premiere-halo" />
      <div className="premiere-object-wrap">
        <div className="premiere-object">
          <div className="premiere-ring premiere-ring-back" />
          <div className="premiere-slab premiere-slab-back" />
          <div className="premiere-slab premiere-slab-middle" />
          <div className="premiere-slab premiere-slab-front">
            <div className="premiere-glare" />
            <span>AI WRAPPED / VOL. {String(year).slice(-2)}</span>
            <Layers3 size={52} strokeWidth={1.4} />
            <strong>{year}</strong>
            <span>THE DEVELOPER EDITION</span>
          </div>
          <div className="premiere-ring premiere-ring-front" />
        </div>
      </div>
    </div>
  );
}
