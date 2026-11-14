import { useEffect } from 'react';
import { useSession } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import type { CasesExercise } from '../exercises';
import { ChooseCase } from '../modes/ChooseCase';
import { ChooseForm } from '../modes/ChooseForm';
import { Feedback } from './Feedback';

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
    const onKey = (e: KeyboardEvent) => {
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
            className="h-full bg-red-600 transition-all"
            style={{ width: `${((s.index + (current ? 1 : 0)) / s.total) * 100}%` }}
          />
        </div>
      </div>

      {ex.mode === 'choose-form' ? (
        <ChooseForm key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />
      ) : (
        <ChooseCase key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />
      )}

      {current && <Feedback ex={ex} attempt={current} onNext={next} />}
    </div>
  );
}
