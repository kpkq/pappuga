/** Попугай-талисман: красный ара с тёмным хохолком, белой щекой и клювом. Цвета — из темы. */
export function ParrotIcon({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* хохолок */}
      <path d="M30 10 C 26 2, 18 2, 16 8 C 22 7, 26 9, 28 13 Z" className="fill-crest-500" />
      <path d="M34 9 C 34 1, 42 0, 46 5 C 40 5, 37 8, 36 12 Z" className="fill-crest-500" />
      {/* голова */}
      <circle cx="30" cy="32" r="20" className="fill-brand-600" />
      {/* белая щека, как у ары */}
      <ellipse cx="37" cy="31" rx="10" ry="9" fill="white" />
      {/* глаз */}
      <circle cx="37" cy="28" r="4.5" className="fill-slate-900" />
      <circle cx="38.3" cy="26.8" r="1.3" fill="white" />
      {/* клюв */}
      <path d="M46 28 C 58 28, 60 40, 52 46 C 52 40, 49 37, 45 37 Z" className="fill-slate-800" />
      <path d="M45 37 C 49 37, 51 39, 50 42 C 48 41, 46 40, 44 40 Z" className="fill-beak-400" />
    </svg>
  );
}

/** Логотип-надпись: P·app·uga — «app» белыми буквами с красным контуром (без фона). */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-block font-extrabold leading-none tracking-tight text-brand-700 ${className}`}>
      P
      <span className="text-white" style={{ WebkitTextStroke: '0.06em var(--color-brand-700)', paintOrder: 'stroke fill' }}>
        app
      </span>
      uga
    </span>
  );
}
