import { useEffect } from 'react';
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
  onFinish,
  onQuit,
}: {
  exercises: CasesExercise[];
  onFinish: (attempts: Attempt[]) => void;
  onQuit: () => void;
}) {
  const s = useSession(exercises);
  const { next, current, finished, attempts } = s;

  useEffect(() => {
    if (finished) onFinish(attempts);
  }, [finished, attempts, onFinish]);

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

  const ex = s.item;
  if (!ex) return null;
  const correctSoFar = attempts.filter((a) => a.correct).length;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            Вопрос {s.index + 1} из {s.total}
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
    </div>
  );
}
