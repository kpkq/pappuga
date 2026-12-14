import type { ReactNode } from 'react';
import type { Attempt } from '../../../core/types';
import { isSelfAccepted, MODE_INFO, type ChunkExercise } from '../exercises';
import { ERROR_KIND_LABELS } from '../labels';
import type { ChunkErrorKind } from '../types';
import { t } from '../../../core/i18n';

export function ChunkSummary({
  exercises,
  attempts,
  onRepeatMistakes,
  onAgain,
  onSetup,
  notice,
}: {
  exercises: ChunkExercise[];
  attempts: Attempt[];
  onRepeatMistakes: (exs: ChunkExercise[]) => void;
  onAgain: () => void;
  onSetup: () => void;
  /** Плашка под заголовком: например, «трудные слова на сегодня прорешаны» */
  notice?: ReactNode;
}) {
  const correct = attempts.filter((a) => a.correct).length;
  const manual = attempts.filter(isSelfAccepted).length;
  const pct = attempts.length ? Math.round((correct / attempts.length) * 100) : 0;
  const mistakes = exercises.map((ex, i) => ({ ex, a: attempts[i] })).filter(({ a }) => a && !a.correct);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Итог подхода', pl: 'Podsumowanie serii' })}</h1>
      {notice}
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t({ ru: 'Точность', pl: 'Trafność' })} value={`${pct}%`} />
        <Stat label={t({ ru: 'Верно', pl: 'Dobrze' })} value={`${correct} / ${attempts.length}`} />
        <Stat label={t({ ru: 'Засчитано вручную', pl: 'Zaliczone ręcznie' })} value={String(manual)} />
      </div>

      {mistakes.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">{t({ ru: 'Ошибки', pl: 'Błędy' })}</h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {mistakes.map(({ ex, a }) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                <span>
                  <b lang="pl">{ex.chunk.pl}</b> <span className="text-slate-500">— {ex.chunk.ru}</span>
                  <span className="block text-sm">
                    <s className="text-rose-600" lang="pl">
                      {a.given}
                    </s>
                    {a.givenCategory && (
                      <span className="text-slate-500"> · {ERROR_KIND_LABELS[a.givenCategory as ChunkErrorKind]}</span>
                    )}
                  </span>
                </span>
                <span className="text-xs text-slate-400">{MODE_INFO[ex.mode].title}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-emerald-700">{t({ ru: 'Без ошибок', pl: 'Bez błędów' })} 🎉</p>
      )}

      <div className="flex flex-wrap gap-2">
        {mistakes.length > 0 && (
          <button
            onClick={() => onRepeatMistakes(mistakes.map((m) => m.ex))}
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Повторить ошибки', pl: 'Powtórz błędy' })} ({mistakes.length})
          </button>
        )}
        <button onClick={onAgain} className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-400">
          {t({ ru: 'Ещё подход', pl: 'Jeszcze jedna seria' })}
        </button>
        <button onClick={onSetup} className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-400">
          {t({ ru: 'К настройке', pl: 'Do ustawień' })}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}
