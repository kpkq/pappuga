import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { gradeDecline } from '../decline';
import type { DeclineExercise } from '../exercises';
import { ADJ_COLUMN_LABELS, CASE_LABELS, GENDER_LABELS, NUMBER_LABELS } from '../labels';
import { useNumberRetry } from '../ui/NumberRetry';
import { t } from '../../../core/i18n';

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
  const retry = useNumberRetry(ex, ex.number);
  return (
    <div className="space-y-6">
      {ex.adjective && ex.column ? (
        <div className="space-y-1">
          <p className="text-3xl font-semibold">
            {ex.adjective.lemma}{' '}
            <span className={ex.phrase ? '' : 'font-normal text-slate-500'}>{ex.lexeme.lemma}</span>
            <span className="ml-3 text-base font-normal text-slate-500">
              {ex.adjective.translation} · {ex.lexeme.translation}
            </span>
          </p>
          <p className="text-xl">
            → <b>{c.pl}</b>, {ADJ_COLUMN_LABELS[ex.column].full}
            <span className="ml-2 text-base text-slate-500">({c.question})</span>
          </p>
          <p className="text-sm text-slate-500">
            {ex.phrase
              ? t({
                  ru: 'Впиши оба слова через пробел: прилагательное и существительное.',
                  pl: 'Wpisz oba słowa ze spacją: przymiotnik i rzeczownik.',
                })
              : t({
                  ru: 'Впиши только прилагательное — существительное показывает род.',
                  pl: 'Wpisz tylko przymiotnik — rzeczownik pokazuje rodzaj.',
                })}
          </p>
        </div>
      ) : (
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
      )}
      {!attempt && retry.note}
      <TypeAnswer
        disabled={attempt !== null}
        state={attempt ? (attempt.correct && (attempt.parts ?? []).every((p) => p.correct) ? 'correct' : 'wrong') : undefined}
        placeholder={ex.phrase ? t({ ru: 'Введи оба слова…', pl: 'Wpisz oba słowa…' }) : undefined}
        onSubmit={(v) => retry.guard(v, () => onAnswer(gradeDecline(ex, v)))}
      />
    </div>
  );
}
