import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import type { SentenceExercise } from '../exercises';
import { CASE_LABELS, NUMBER_LABELS, TRIGGER_LABELS, VARIANT_LABELS } from '../labels';
import type { Case } from '../types';
import { ReferenceLink } from './ReferenceLink';

export function Feedback({
  ex,
  attempt,
  onNext,
}: {
  ex: SentenceExercise;
  attempt: Attempt;
  onNext: () => void;
}) {
  const { slot } = ex;
  const rule = rulesById.get(slot.rule);
  const caseName = (c: Case) => `${CASE_LABELS[c].pl} (${CASE_LABELS[c].ru.toLowerCase()})`;

  let wrongNote: string | null = null;
  if (!attempt.correct) {
    if (ex.mode === 'choose-form') {
      const opt = ex.options.find((o) => o.form === attempt.given);
      if (opt)
        wrongNote = `«${opt.form}» — это ${caseName(opt.case)}, ${NUMBER_LABELS[opt.number]}${
          opt.variant ? `, ${VARIANT_LABELS[opt.variant]}` : ''
        }`;
    } else if (ex.mode === 'find-error' && attempt.tags.includes('error-missed')) {
      wrongNote = `«${attempt.given}» стоит правильно. Ошибка была в слове «${ex.wrong.form}» — это ${caseName(
        ex.wrong.case,
      )}, ${NUMBER_LABELS[ex.wrong.number]}, а нужна форма «${slot.answer}».`;
    } else if (ex.mode === 'type-form' || ex.mode === 'find-error') {
      const gc = attempt.givenCategory as Case | undefined;
      wrongNote = attempt.diacriticOnly
        ? 'Почти верно — проверь польские буквы (ą, ę, ó, ł…).'
        : gc
          ? `«${attempt.given}» — это ${caseName(gc)}`
          : `«${attempt.given}» — такой формы нет среди известных форм этого слова`;
    } else {
      wrongNote = `Ты выбрал ${caseName(attempt.given as Case)}`;
    }
  }

  return (
    <div
      className={`space-y-4 rounded-xl border p-5 ${
        attempt.correct ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
      }`}
    >
      <div className="flex items-baseline justify-between gap-4">
        <div className={`text-lg font-semibold ${attempt.correct ? 'text-emerald-700' : 'text-rose-700'}`}>
          {attempt.correct ? '✓ Верно' : '✗ Неверно'}
        </div>
        {slot.exception && (
          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
            Исключение
          </span>
        )}
      </div>

      {wrongNote && <p className="text-rose-800">{wrongNote}</p>}

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Правильно</dt>
        <dd>
          <b>{slot.answer}</b> — {caseName(slot.case)}, {NUMBER_LABELS[slot.number]}
          <span className="text-slate-500"> · от «{slot.lemma}»</span>
        </dd>
        {slot.trigger.type !== 'none' && (
          <>
            <dt className="text-slate-500">Почему</dt>
            <dd>
              {TRIGGER_LABELS[slot.trigger.type]} <mark className="rounded bg-amber-200 px-1">{slot.trigger.word}</mark>
            </dd>
          </>
        )}
        <dt className="text-slate-500">Перевод</dt>
        <dd>{ex.sentence.translation}</dd>
      </dl>

      {slot.exception && slot.exceptionNote && (
        <p className="rounded-lg bg-violet-100 p-3 text-sm text-violet-900">{slot.exceptionNote}</p>
      )}

      {rule && (
        <div className="rounded-lg bg-white/70 p-3 text-sm">
          <div className="font-medium">{rule.title}</div>
          <p className="mt-1 text-slate-600">{rule.explanation}</p>
          <p className="mt-1 italic text-slate-500">{rule.examples.join(' · ')}</p>
        </div>
      )}

      <ReferenceLink c={slot.case} />

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:inline-block"
      >
        Дальше <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}
