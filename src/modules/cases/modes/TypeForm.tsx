import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { lexemes } from '../data';
import { gradeTypeForm, type TypeFormExercise } from '../exercises';
import { NumberHint, SentenceView } from '../ui/SentenceView';

export function TypeForm({
  ex,
  attempt,
  onAnswer,
}: {
  ex: TypeFormExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const active = !attempt ? (
    <span className="inline-block min-w-24 border-b-2 border-slate-400 text-center text-base text-slate-400">
      {ex.slot.lemma}
    </span>
  ) : attempt.correct ? (
    <b className="text-emerald-700">{ex.slot.answer}</b>
  ) : (
    <>
      <s className="text-rose-600">{attempt.given}</s> <b className="text-emerald-700">{ex.slot.answer}</b>
    </>
  );

  return (
    <div className="space-y-6">
      <SentenceView sentence={ex.sentence} slotIdx={ex.slotIdx} active={active} highlightTrigger={attempt !== null} />
      <p className="text-sm text-slate-500">
        Напиши нужную форму слова <b>{ex.slot.lemma}</b>
        <NumberHint number={ex.slot.number} />
      </p>
      <TypeAnswer
        disabled={attempt !== null}
        state={attempt ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        onSubmit={(v) => onAnswer(gradeTypeForm(ex, v, lexemes))}
      />
    </div>
  );
}
