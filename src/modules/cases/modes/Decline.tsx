import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { gradeDecline } from '../decline';
import type { DeclineExercise } from '../exercises';
import { CASE_LABELS, GENDER_LABELS, NUMBER_LABELS } from '../labels';

export function Decline({
  ex,
  attempt,
  onAnswer,
}: {
  ex: DeclineExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const c = CASE_LABELS[ex.case];
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-3xl font-semibold">
          {ex.lexeme.lemma}
          <span className="ml-3 text-base font-normal text-slate-500">
            {ex.lexeme.translation} · {GENDER_LABELS[ex.lexeme.gender]}
          </span>
        </p>
        <p className="text-xl">
          → <b>{c.pl}</b>, {NUMBER_LABELS[ex.number]}
          <span className="ml-2 text-base text-slate-500">({c.question})</span>
        </p>
      </div>
      <TypeAnswer
        disabled={attempt !== null}
        state={attempt ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        onSubmit={(v) => onAnswer(gradeDecline(ex, v))}
      />
    </div>
  );
}
