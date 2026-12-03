import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import type { PronounExercise } from '../exercises';
import { CASE_LABELS } from '../labels';
import { gradePronoun } from '../pronounExercises';
import { t } from '../../../core/i18n';

export function Pronouns({
  ex,
  attempt,
  onAnswer,
}: {
  ex: PronounExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const [before, after] = ex.frame.split('___');
  return (
    <div className="space-y-6">
      <p className="text-2xl leading-relaxed">
        {before}
        {attempt ? (
          <b className={attempt.correct ? 'text-emerald-700' : 'text-rose-600'}>
            {attempt.correct ? attempt.given : ex.accepted[0]}
          </b>
        ) : (
          <span className="inline-block min-w-20 border-b-2 border-slate-400 text-center text-base text-slate-400">
            {ex.pronoun.lemma}
          </span>
        )}
        {after}
      </p>
      <p className="text-sm text-slate-500">
        {t({ ru: 'Поставь', pl: 'Postaw' })} <b>{ex.pronoun.lemma}</b> ({ex.pronoun.translation}){' '}
        {t({ ru: 'в', pl: 'w przypadku:' })} {CASE_LABELS[ex.case].pl} ·{' '}
        {ex.context === 'prep'
          ? t({ ru: 'после предлога', pl: 'po przyimku' })
          : t({ ru: 'без предлога', pl: 'bez przyimka' })}
      </p>
      <TypeAnswer
        disabled={attempt !== null}
        state={attempt ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        onSubmit={(v) => onAnswer(gradePronoun(ex, v))}
      />
    </div>
  );
}
