import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { isSentenceExercise, type CasesExercise } from '../exercises';
import { ChooseCase } from '../modes/ChooseCase';
import { ChooseForm } from '../modes/ChooseForm';
import { Decline } from '../modes/Decline';
import { FindError } from '../modes/FindError';
import { Pronouns } from '../modes/Pronouns';
import { TypeForm } from '../modes/TypeForm';
import { Feedback } from './Feedback';
import { TypedFeedback } from './TypedFeedback';

export function Session({
  exercises,
  initialAttempts = [],
  phaseSize,
  onProgress,
  onFinish,
  onQuit,
}: {
  exercises: CasesExercise[];
  initialAttempts?: Attempt[];
  /** «Две фазы»: первые phaseSize заданий — фаза 1 (выбор), остальные — фаза 2 (ввод) */
  phaseSize?: number;
  /** После каждого ответа — чтобы сохранить незаконченный подход */
  onProgress?: (attempts: Attempt[]) => void;
  onFinish: (attempts: Attempt[]) => void;
  onQuit: () => void;
}) {
  const s = useSession(exercises, initialAttempts);
  const { next, current, finished, attempts } = s;
  // экран между фазами: показываем, когда дошли до первого задания фазы 2
  const [phase2Started, setPhase2Started] = useState(false);
  const atPhaseBreak = !!phaseSize && s.index === phaseSize && !current && !phase2Started;

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  useEffect(() => {
    if (attempts.length > initialAttempts.length) onProgressRef.current?.(attempts);
  }, [attempts, initialAttempts.length]);

  useEffect(() => {
    if (finished) onFinish(attempts);
  }, [finished, attempts, onFinish]);

  useEffect(() => {
    if (!atPhaseBreak) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        setPhase2Started(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [atPhaseBreak]);

  useEffect(() => {
    if (!current) return;
    // То же нажатие Enter, которым отправили ответ, может долететь сюда уже после подписки —
    // игнорируем события, созданные раньше, чем появилась обратная связь.
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, next]);

  // новый вопрос — к началу страницы (на телефоне после длинной обратной связи ты внизу)
  useEffect(() => {
    if (s.index > 0) window.scrollTo({ top: 0 });
  }, [s.index]);

  const ex = s.item;
  if (!ex) return null;
  const correctSoFar = attempts.filter((a) => a.correct).length;

  // номер вопроса внутри фазы
  const inPhase2 = !!phaseSize && s.index >= phaseSize;
  const qNum = phaseSize ? (inPhase2 ? s.index - phaseSize : s.index) + 1 : s.index + 1;
  const qTotal = phaseSize ? (inPhase2 ? s.total - phaseSize : phaseSize) : s.total;

  if (atPhaseBreak) {
    const p1 = attempts.slice(0, phaseSize);
    const ok = p1.filter((a) => a.correct).length;
    return (
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <div className="text-sm font-medium text-brand-700">Фаза 1 из 2 пройдена</div>
        <div className="text-4xl font-bold tabular-nums">
          {ok} / {p1.length}
        </div>
        <p className="mx-auto max-w-md text-slate-600">
          Теперь те же предложения в другом порядке — но вариантов уже не будет: <b>впиши форму сам</b>.
        </p>
        <button
          onClick={() => setPhase2Started(true)}
          className="rounded-xl bg-brand-600 px-6 py-3 text-lg font-semibold text-white hover:bg-brand-700"
        >
          Начать фазу 2 <span className="ml-1 text-sm opacity-70">Enter</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            {phaseSize && (
              <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">
                Фаза {inPhase2 ? '2 · ввод' : '1 · выбор'}
              </span>
            )}
            Вопрос {qNum} из {qTotal}
          </span>
          <span className="flex items-center gap-4">
            <span>Верно: {correctSoFar}</span>
            <button onClick={onQuit} className="hover:text-slate-900">
              Завершить
            </button>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-brand-600 transition-all"
            style={{ width: `${((s.index + (current ? 1 : 0)) / s.total) * 100}%` }}
          />
        </div>
      </div>

      {ex.mode === 'choose-form' && <ChooseForm key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}
      {ex.mode === 'choose-case' && <ChooseCase key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}
      {ex.mode === 'find-error' && <FindError key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}
      {ex.mode === 'type-form' && <TypeForm key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}
      {ex.mode === 'decline' && <Decline key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}
      {ex.mode === 'pronouns' && <Pronouns key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />}

      {current &&
        (isSentenceExercise(ex) ? (
          <Feedback ex={ex} attempt={current} onNext={next} />
        ) : (
          <TypedFeedback ex={ex} attempt={current} onNext={next} />
        ))}

      {/* Телефон: «Дальше» закреплена внизу экрана, над панелью браузера и «чёлкой» снизу */}
      {current && (
        <>
          <div className="h-20 sm:hidden" aria-hidden="true" />
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
            <button
              onClick={next}
              className={`w-full rounded-xl py-3.5 text-lg font-semibold text-white ${
                current.correct ? 'bg-brand-600 active:bg-brand-700' : 'bg-slate-900 active:bg-slate-700'
              }`}
            >
              Дальше →
            </button>
          </div>
        </>
      )}
    </div>
  );
}
