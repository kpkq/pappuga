import { useEffect } from 'react';
import type { Attempt } from '../../../core/types';
import type { AttemptDraft } from '../../../core/session/useSession';
import { gradeChooseCase, type ChooseCaseExercise } from '../exercises';
import { CASE_LABELS } from '../labels';
import { CASES } from '../types';
import { SentenceView } from '../ui/SentenceView';
import { t } from '../../../core/i18n';

export function ChooseCase({
  ex,
  attempt,
  onAnswer,
}: {
  ex: ChooseCaseExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const answered = attempt !== null;

  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= CASES.length) onAnswer(gradeChooseCase(ex, CASES[n - 1]));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ex, answered, onAnswer]);

  return (
    <div className="space-y-6">
      <SentenceView
        sentence={ex.sentence}
        slotIdx={ex.slotIdx}
        highlightTrigger={answered}
        active={<b className="rounded bg-sky-100 px-1 text-sky-800">{ex.slot.answer}</b>}
      />
      <p className="text-sm text-slate-500">
        {t({ ru: 'В каком падеже выделенное слово?', pl: 'W jakim przypadku jest wyróżnione słowo?' })}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CASES.map((c, i) => {
          let cls = 'border-slate-200 bg-white hover:border-slate-400';
          if (answered) {
            if (c === ex.slot.case) cls = 'border-emerald-500 bg-emerald-50';
            else if (c === attempt.given) cls = 'border-rose-500 bg-rose-50';
            else cls = 'border-slate-200 bg-white opacity-50';
          }
          return (
            <button
              key={c}
              disabled={answered}
              onClick={() => onAnswer(gradeChooseCase(ex, c))}
              className={`rounded-lg border-2 px-3 py-2 text-left transition ${cls}`}
            >
              <div className="flex items-baseline gap-2">
                <span className="text-xs text-slate-400">{i + 1}</span>
                <span className="font-medium">{CASE_LABELS[c].pl}</span>
              </div>
              <div className="pl-4 text-xs text-slate-500">{CASE_LABELS[c].question}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
