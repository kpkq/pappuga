import { useEffect } from 'react';
import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { gradeRecognize, type RecognizeExercise } from '../exercises';

/** Узнавание: перевод → выбрать польскую фразу из 4. Клавиши 1–4. */
export function Recognize({
  ex,
  attempt,
  onAnswer,
}: {
  ex: RecognizeExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const answered = attempt !== null;

  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= ex.options.length) onAnswer(gradeRecognize(ex, ex.options[n - 1]));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ex, answered, onAnswer]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">Как сказать по-польски:</p>
        <p className="text-2xl font-semibold">{ex.chunk.ru}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {ex.options.map((o, i) => {
          let cls = 'border-slate-200 bg-white hover:border-slate-400';
          if (answered) {
            if (o.correct) cls = 'border-emerald-500 bg-emerald-50';
            else if (o.text === attempt.given) cls = 'border-rose-500 bg-rose-50';
            else cls = 'border-slate-200 bg-white opacity-50';
          }
          return (
            <button
              key={o.text}
              disabled={answered}
              onClick={() => onAnswer(gradeRecognize(ex, o))}
              className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-lg transition ${cls}`}
              lang="pl"
            >
              <span className="text-xs text-slate-400">{i + 1}</span>
              {o.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
