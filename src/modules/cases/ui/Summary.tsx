import type { ReactNode } from 'react';
import { attemptOk, flatAttempts, type Attempt } from '../../../core/types';
import type { Confusion } from '../confusions';
import { rulesById } from '../data';
import { exercisePrompt, isSentenceExercise, type CasesExercise } from '../exercises';
import { ADJ_COLUMN_LABELS, CASE_LABELS, NUMBER_LABELS } from '../labels';
import type { Case } from '../types';
import { ConfusionSessionNote } from './ConfusionStats';
import { t } from '../../../core/i18n';

/** Что показать в строке ошибки: подпись и было ли исключение. */
function describe(ex: CasesExercise): { label: string; exception: boolean } {
  if (isSentenceExercise(ex))
    return { label: rulesById.get(ex.slot.rule)?.title ?? ex.slot.rule, exception: ex.slot.exception };
  if (ex.mode === 'decline' && ex.adjective && ex.column)
    return { label: `${CASE_LABELS[ex.case].pl}, ${ADJ_COLUMN_LABELS[ex.column].full}`, exception: false };
  if (ex.mode === 'decline')
    return {
      label: `${CASE_LABELS[ex.case].pl}, ${NUMBER_LABELS[ex.number]}`,
      exception: ex.lexeme.exception,
    };
  return {
    label: `${CASE_LABELS[ex.case].pl}, ${ex.context === 'prep' ? t({ ru: 'после предлога', pl: 'po przyimku' }) : t({ ru: 'без предлога', pl: 'bez przyimka' })}`,
    exception: false,
  };
}

export function Summary({
  exercises,
  attempts,
  phaseSize,
  onRepeatMistakes,
  onAgain,
  onSetup,
  notice,
  confusion,
}: {
  exercises: CasesExercise[];
  attempts: Attempt[];
  phaseSize?: number;
  onRepeatMistakes: (exs: CasesExercise[]) => void;
  onAgain: () => void;
  onSetup: () => void;
  /** Плашка под заголовком: например, «трудные слова на сегодня прорешаны» */
  notice?: ReactNode;
  /** Подход был по набору «Частая путаница» — показать итог по его сторонам */
  confusion?: Confusion;
}) {
  // счёт — по словам: у парного задания два ответа
  const words = flatAttempts(attempts);
  const phases = phaseSize
    ? [flatAttempts(attempts.slice(0, phaseSize)), flatAttempts(attempts.slice(phaseSize))].map((list) => ({
        ok: list.filter((a) => a.correct).length,
        total: list.length,
      }))
    : null;
  const correct = words.filter((a) => a.correct).length;
  const pct = words.length ? Math.round((correct / words.length) * 100) : 0;
  const avgSec = attempts.length ? attempts.reduce((s, a) => s + a.ms, 0) / attempts.length / 1000 : 0;
  const mistakes = exercises
    .map((ex, i) => ({ ex, a: attempts[i] }))
    .filter(({ a }) => a && !attemptOk(a));

  const show = (ex: CasesExercise, v: string) => (ex.mode === 'choose-case' ? CASE_LABELS[v as Case].pl : v);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Итог подхода', pl: 'Podsumowanie serii' })}</h1>
      {notice}
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t({ ru: 'Точность', pl: 'Trafność' })} value={`${pct}%`} />
        <Stat label={t({ ru: 'Верно', pl: 'Dobrze' })} value={`${correct} / ${words.length}`} />
        <Stat label={t({ ru: 'Среднее время', pl: 'Średni czas' })} value={`${avgSec.toFixed(1)} ${t({ ru: 'с', pl: 's' })}`} />
      </div>

      {phases && (
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t({ ru: 'Фаза 1 · выбор', pl: 'Faza 1 · wybór' })} value={`${phases[0].ok} / ${phases[0].total}`} />
          <Stat label={t({ ru: 'Фаза 2 · ввод', pl: 'Faza 2 · wpisywanie' })} value={`${phases[1].ok} / ${phases[1].total}`} />
          <p className="col-span-2 text-sm text-slate-500">
            {phases[1].ok >= phases[0].ok
              ? t({
                  ru: 'Отлично — узнавание перешло в умение писать самому.',
                  pl: 'Świetnie — rozpoznawanie zamieniło się w umiejętność pisania.',
                })
              : t({
                  ru: 'Выбрать из вариантов пока проще, чем написать самому — такие слова стоит повторить в режиме ввода.',
                  pl: 'Wybór z wariantów jest na razie łatwiejszy niż pisanie — takie słowa warto powtórzyć w trybie wpisywania.',
                })}
          </p>
        </div>
      )}

      {confusion && <ConfusionSessionNote confusion={confusion} attempts={attempts} />}

      {mistakes.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">{t({ ru: 'Ошибки', pl: 'Błędy' })}</h2>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {mistakes.map(({ ex, a }) => {
              const d = describe(ex);
              return (
                <li key={ex.key} className="p-3 text-sm">
                  <div className="text-base">{exercisePrompt(ex)}</div>
                  {[a, ...(a.parts ?? [])]
                    .filter((w) => !w.correct)
                    .map((w) => (
                      <div key={w.id} className="mt-1">
                        <s className="text-rose-600">{show(ex, w.given) || '—'}</s> →{' '}
                        <b className="text-emerald-700">{show(ex, w.expected)}</b>
                        <span className="text-slate-500"> · {d.label}</span>
                        {d.exception && <span className="ml-2 text-violet-700">· {t({ ru: 'исключение', pl: 'wyjątek' })}</span>}
                      </div>
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="text-emerald-700">{t({ ru: 'Без ошибок', pl: 'Bez błędów' })} 🎉</p>
      )}

      <div className="flex flex-wrap gap-3">
        {mistakes.length > 0 && (
          <button
            onClick={() => onRepeatMistakes(mistakes.map((m) => m.ex))}
            className="rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Повторить ошибки', pl: 'Powtórz błędy' })} ({mistakes.length})
          </button>
        )}
        <button
          onClick={onAgain}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-medium hover:border-slate-400"
        >
          {t({ ru: 'Ещё подход', pl: 'Jeszcze jedna seria' })}
        </button>
        <button onClick={onSetup} className="px-3 py-2.5 text-slate-600 hover:text-slate-900">
          {t({ ru: 'Другие настройки', pl: 'Inne ustawienia' })}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}
