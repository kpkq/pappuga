import { t } from '../core/i18n';
/** Счётчики по статусам — у каждого модуля свои, форма общая. */
export interface ProgressCounts {
  total: number;
  new: number;
  learning: number;
  known: number;
  errors: number;
  due: number;
  /** Из «ошибок» — сколько заданий с ошибкой сегодня (для «+N») */
  errorsToday?: number;
}

/**
 * Полоска прогресса по статусам. Цвета — один оттенок бренда от светлого (изучается)
 * к тёмному (выучено) + ошибки оранжевым (не путать с красным бренда); подписи всегда текстом.
 */
export function ProgressBar({ counts }: { counts: ProgressCounts }) {
  const { total } = counts;
  if (!total) return null;
  const learning = counts.learning;
  const known = counts.known;
  const errors = counts.errors;
  const fresh = counts.new;
  const seg = (n: number) => `${(n / total) * 100}%`;
  const items: { n: number; label: string; cls: string; today?: number }[] = [
    { n: known, label: t({ ru: 'выучено', pl: 'opanowane' }), cls: 'bg-brand-700' },
    { n: learning, label: t({ ru: 'изучается', pl: 'w nauce' }), cls: 'bg-brand-200' },
    // ошибки — за последние 7 дней (SPEC §8), «+N» — из них сегодня
    { n: errors, label: t({ ru: 'ошибки', pl: 'błędy' }), cls: 'bg-beak-500', today: counts.errorsToday },
    { n: fresh, label: t({ ru: 'новые', pl: 'nowe' }), cls: 'bg-slate-200' },
  ];
  return (
    <div className="space-y-1.5">
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {items.map(
          (it) =>
            it.n > 0 && (
              <div key={it.label} className={it.cls} style={{ width: seg(it.n) }} title={`${it.label}: ${it.n}`} />
            ),
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {items.map((it) => (
          <span key={it.label} className="flex items-center gap-1.5">
            <span className={`inline-block size-2 rounded-full ${it.cls}`} />
            {it.label} {it.n}
            {!!it.today && (
              <span
                title={t({ ru: 'ошибся сегодня', pl: 'błąd dzisiaj' })}
                className="rounded bg-beak-300/40 px-1 tabular-nums text-slate-700"
              >
                +{it.today}
              </span>
            )}
          </span>
        ))}
        {counts.due > 0 && (
          <span className="text-brand-700">
            · {t({ ru: 'на повторение сегодня', pl: 'do powtórki dziś' })}: {counts.due}
          </span>
        )}
      </div>
    </div>
  );
}
