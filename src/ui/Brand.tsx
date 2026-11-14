/** Попугай-талисман: голова с хохолком и клювом. Цвета — из темы (brand / beak / crest). */
export function ParrotIcon({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* хохолок */}
      <path d="M30 10 C 26 2, 18 2, 16 8 C 22 7, 26 9, 28 13 Z" className="fill-crest-500" />
      <path d="M34 9 C 34 1, 42 0, 46 5 C 40 5, 37 8, 36 12 Z" className="fill-crest-500" />
      {/* голова */}
      <circle cx="30" cy="32" r="20" className="fill-brand-500" />
      {/* щека */}
      <circle cx="26" cy="38" r="7" className="fill-beak-300" opacity="0.55" />
      {/* глаз */}
      <circle cx="36" cy="27" r="6" fill="white" />
      <circle cx="37.5" cy="27" r="3" className="fill-slate-900" />
      <circle cx="38.5" cy="25.8" r="1" fill="white" />
      {/* клюв */}
      <path d="M46 28 C 58 28, 60 40, 52 46 C 52 40, 49 37, 45 37 Z" className="fill-beak-500" />
      <path d="M45 37 C 49 37, 51 39, 50 42 C 48 41, 46 40, 44 40 Z" className="fill-beak-400" />
    </svg>
  );
}

/** Логотип-надпись: Pa·pp·uga — «pp» как «app» внутри «papuga». */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-extrabold tracking-tight ${className}`}>
      <span className="text-brand-700">Pa</span>
      <span className="text-beak-500">pp</span>
      <span className="text-brand-700">uga</span>
    </span>
  );
}
