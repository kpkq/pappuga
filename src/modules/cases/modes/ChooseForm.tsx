import { useEffect } from 'react';
import type { Attempt } from '../../../core/types';
import type { AttemptDraft } from '../../../core/session/useSession';
import { gradeChooseForm, type ChooseFormExercise } from '../exercises';
import { Blank, NumberHint, SentenceView } from '../ui/SentenceView';

export function ChooseForm({
  ex,
  attempt,
  onAnswer,
}: {
  ex: ChooseFormExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const answered = attempt !== null;

  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= ex.options.length) onAnswer(gradeChooseForm(ex, ex.options[n - 1]));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ex, answered, onAnswer]);

  const active = !answered ? (
    <Blank />
  ) : attempt.correct ? (
    <b className="text-emerald-700">{ex.slot.answer}</b>
  ) : (
    <>
      <s className="text-rose-600">{attempt.given}</s> <b className="text-emerald-700">{ex.slot.answer}</b>
    </>
  );

  return (
    <div className="space-y-6">
      <SentenceView sentence={ex.sentence} slotIdx={ex.slotIdx} active={active} highlightTrigger={answered} />
      <p className="text-sm text-slate-500">
        Вставь нужную форму слова <b>{ex.slot.lemma}</b>
        <NumberHint number={ex.slot.number} />
      </p>
      <div className="grid grid-cols-2 gap-3">
        {ex.options.map((o, i) => {
          let cls = 'border-slate-200 bg-white hover:border-slate-400';
          if (answered) {
            if (o.correct) cls = 'border-emerald-500 bg-emerald-50';
            else if (o.form === attempt.given) cls = 'border-rose-500 bg-rose-50';
            else cls = 'border-slate-200 bg-white opacity-50';
          }
          return (
            <button
              key={o.form}
              disabled={answered}
              onClick={() => onAnswer(gradeChooseForm(ex, o))}
              className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-lg transition ${cls}`}
            >
              <span className="text-xs text-slate-400">{i + 1}</span>
              {o.form}
            </button>
          );
        })}
      </div>
    </div>
  );
}
