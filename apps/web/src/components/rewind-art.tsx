export function RewindArt({ kind }: { kind: 'orb' | 'wave' | 'bars' | 'moon' }) {
  return (
    <div className={`rewind-art rewind-art-${kind}`} aria-hidden="true">
      {kind === 'orb' && (
        <svg viewBox="0 0 280 180">
          {Array.from({ length: 14 }, (_, i) => (
            <ellipse key={i} cx="140" cy="90" rx={32 + i * 6} ry={19 + i * 3.4}
              transform={`rotate(${i * 15} 140 90)`} fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".8" />
          ))}
          <circle cx="140" cy="90" r="19" fill="currentColor" />
        </svg>
      )}
      {kind === 'wave' && (
        <svg viewBox="0 0 280 100">
          <path d="M0 50H25L40 15L60 90L85 32L105 70L128 8L150 65L170 35L192 90L218 10L240 50H280"
            fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        </svg>
      )}
      {kind === 'moon' && (
        <svg viewBox="0 0 250 150">
          <path d="M170 119A63 63 0 1 1 119 13a57 57 0 0 0 51 106Z" fill="currentColor" />
          <path d="M30 30h16m-8-8v16M202 100h14m-7-7v14" stroke="currentColor" strokeWidth="2" />
        </svg>
      )}
      {kind === 'bars' && Array.from({ length: 27 }, (_, i) => (
        <i key={i} style={{ height: `${20 + Math.round((Math.sin(i * 1.7) + 1) * 37)}%`, animationDelay: `${i * 12}ms` }} />
      ))}
    </div>
  );
}
