import { attemptOk, flatAttempts, type Attempt } from '../../../core/types';
import { rulesById } from '../data';
import { exercisePrompt, isSentenceExercise, type CasesExercise } from '../exercises';
import { ADJ_COLUMN_LABELS, CASE_LABELS, NUMBER_LABELS } from '../labels';
import type { Case } from '../types';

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
    label: `${CASE_LABELS[ex.case].pl}, ${ex.context === 'prep' ? 'после предлога' : 'без предлога'}`,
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
}: {
  exercises: CasesExercise[];
  attempts: Attempt[];
  phaseSize?: number;
  onRepeatMistakes: (exs: CasesExercise[]) => void;
  onAgain: () => void;
  onSetup: () => void;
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
      <h1 className="text-2xl font-bold">Итог подхода</h1>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Точность" value={`${pct}%`} />
        <Stat label="Верно" value={`${correct} / ${words.length}`} />
        <Stat label="Среднее время" value={`${avgSec.toFixed(1)} с`} />
      </div>

      {phases && (
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Фаза 1 · выбор" value={`${phases[0].ok} / ${phases[0].total}`} />
          <Stat label="Фаза 2 · ввод" value={`${phases[1].ok} / ${phases[1].total}`} />
          <p className="col-span-2 text-sm text-slate-500">
            {phases[1].ok >= phases[0].ok
              ? 'Отлично — узнавание перешло в умение писать самому.'
              : 'Выбрать из вариантов пока проще, чем написать самому — такие слова стоит повторить в режиме ввода.'}
          </p>
        </div>
      )}

      {mistakes.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">Ошибки</h2>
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
                        {d.exception && <span className="ml-2 text-violet-700">· исключение</span>}
                      </div>
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="text-emerald-700">Без ошибок 🎉</p>
      )}

      <div className="flex flex-wrap gap-3">
        {mistakes.length > 0 && (
          <button
            onClick={() => onRepeatMistakes(mistakes.map((m) => m.ex))}
            className="rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
          >
            Повторить ошибки ({mistakes.length})
          </button>
        )}
        <button
          onClick={onAgain}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-medium hover:border-slate-400"
        >
          Ещё подход
        </button>
        <button onClick={onSetup} className="px-3 py-2.5 text-slate-600 hover:text-slate-900">
          Другие настройки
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
