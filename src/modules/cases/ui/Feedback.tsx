import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import { pairOrder, type SentenceExercise } from '../exercises';
import { CASE_LABELS, GENDER_LABELS, NUMBER_LABELS, TRIGGER_LABELS, VARIANT_LABELS } from '../labels';
import type { Case, Slot } from '../types';
import { ReferenceLink } from './ReferenceLink';

const caseName = (c: Case) => `${CASE_LABELS[c].pl} (${CASE_LABELS[c].ru.toLowerCase()})`;

/** Почему неверно — для одного слова (используется и в паре). */
function wordNote(slot: Slot, a: Attempt, noun?: Slot): string | null {
  if (a.correct) return null;
  if (a.tags.includes('error-kind:agreement') && noun)
    return `«${a.given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${noun.answer}» (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`;
  if (a.diacriticOnly) return 'Почти верно — проверь польские буквы (ą, ę, ó, ł…).';
  const gc = a.givenCategory as Case | undefined;
  if (!a.given) return 'Слово не вписано.';
  if (gc) return `«${a.given}» — это ${caseName(gc)}.`;
  return `«${a.given}» — такой формы нет среди известных форм слова «${slot.lemma}».`;
}

/** Обратная связь парного задания: по строке на каждое слово, правило — одно на двоих. */
function PairFeedback({ ex, attempt, onNext }: { ex: SentenceExercise; attempt: Attempt; onNext: () => void }) {
  const pair = ex.pair!;
  const adjA = attempt.parts?.[0];
  const ok = attempt.correct && !!adjA?.correct;
  const rule = rulesById.get(ex.slot.rule);
  const rows: { slot: Slot; a: Attempt | undefined; noun?: Slot }[] = pairOrder(ex).map((w) =>
    w === 'adj' ? { slot: pair.slot, a: adjA, noun: ex.slot } : { slot: ex.slot, a: attempt },
  );
  return (
    <div className={`space-y-4 rounded-xl border p-5 ${ok ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'}`}>
      <div className="flex items-baseline justify-between gap-4">
        <div className={`text-lg font-semibold ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
          {ok ? '✓ Верно' : attempt.correct || adjA?.correct ? '½ Одно слово верно' : '✗ Неверно'}
        </div>
        {ex.slot.exception && (
          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">Исключение</span>
        )}
      </div>

      <ul className="space-y-1.5 text-sm">
        {rows.map(({ slot, a, noun }) => {
          const note = a && wordNote(slot, a, noun);
          return (
            <li key={slot.lemma}>
              <span className={a?.correct ? 'text-emerald-700' : 'text-rose-700'}>{a?.correct ? '✓' : '✗'}</span>{' '}
              <b>{slot.answer}</b>{' '}
              <span className="text-slate-500">
                — {slot.pos === 'adj' ? 'прилагательное' : 'существительное'} от «{slot.lemma}»
              </span>
              {note && <div className="text-rose-800">{note}</div>}
            </li>
          );
        })}
      </ul>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Правильно</dt>
        <dd>
          <b>{rows.map((r) => r.slot.answer).join(' ')}</b> — {caseName(ex.slot.case)}, {NUMBER_LABELS[ex.slot.number]},{' '}
          {GENDER_LABELS[ex.slot.gender]}
        </dd>
        {ex.slot.trigger.type !== 'none' && (
          <>
            <dt className="text-slate-500">Почему</dt>
            <dd>
              {TRIGGER_LABELS[ex.slot.trigger.type]} <mark className="rounded bg-amber-200 px-1">{ex.slot.trigger.word}</mark>
            </dd>
          </>
        )}
        <dt className="text-slate-500">Перевод</dt>
        <dd>{ex.sentence.translation}</dd>
      </dl>

      {ex.slot.exception && ex.slot.exceptionNote && (
        <p className="rounded-lg bg-violet-100 p-3 text-sm text-violet-900">{ex.slot.exceptionNote}</p>
      )}

      {rule && (
        <div className="rounded-lg bg-white/70 p-3 text-sm">
          <div className="font-medium">{rule.title}</div>
          <p className="mt-1 text-slate-600">{rule.explanation}</p>
          <p className="mt-1 italic text-slate-500">{rule.examples.join(' · ')}</p>
        </div>
      )}

      <ReferenceLink c={ex.slot.case} />

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        Дальше <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}

export function Feedback({
  ex,
  attempt,
  onNext,
}: {
  ex: SentenceExercise;
  attempt: Attempt;
  onNext: () => void;
}) {
  if (ex.pair) return <PairFeedback ex={ex} attempt={attempt} onNext={onNext} />;
  const { slot } = ex;
  const rule = rulesById.get(slot.rule);

  const noun = slot.agreesWith !== undefined ? ex.sentence.slots[slot.agreesWith] : undefined;
  const agreement = attempt.tags.includes('error-kind:agreement');

  let wrongNote: string | null = null;
  if (!attempt.correct) {
    if (agreement && noun) {
      wrongNote = `«${attempt.given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${noun.answer}» (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`;
    } else if (ex.mode === 'choose-form') {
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
        {noun && (
          <>
            <dt className="text-slate-500">Согласуется с</dt>
            <dd>
              {noun.answer} <span className="text-slate-500">— {GENDER_LABELS[noun.gender]}, {NUMBER_LABELS[noun.number]}</span>
            </dd>
          </>
        )}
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
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        Дальше <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}
