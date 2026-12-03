import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import { pairOrder, type SentenceExercise } from '../exercises';
import { caseName, GENDER_LABELS, NUMBER_LABELS, TRIGGER_LABELS, VARIANT_LABELS } from '../labels';
import type { Case, Slot } from '../types';
import { ReferenceLink } from './ReferenceLink';
import { t } from '../../../core/i18n';

const DIACRITIC_NOTE = {
  ru: 'Почти верно — проверь польские буквы (ą, ę, ó, ł…).',
  pl: 'Prawie dobrze — sprawdź polskie litery (ą, ę, ó, ł…).',
};

/** Ошибка согласования: падеж верный, но род или число — нет. */
const agreementNote = (given: string, noun: Slot) =>
  t({
    ru: `«${given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${noun.answer}» (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`,
    pl: `„${given}” — przypadek dobry, ale nie ten rodzaj lub liczba: przymiotnik uzgadnia się z „${noun.answer}” (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`,
  });

/** Почему неверно — для одного слова (используется и в паре). */
function wordNote(slot: Slot, a: Attempt, noun?: Slot): string | null {
  if (a.correct) return null;
  if (a.tags.includes('error-kind:agreement') && noun)
    return agreementNote(a.given, noun);
  if (a.diacriticOnly) return t(DIACRITIC_NOTE);
  const gc = a.givenCategory as Case | undefined;
  if (!a.given) return t({ ru: 'Слово не вписано.', pl: 'Nie wpisano słowa.' });
  if (gc) return t({ ru: `«${a.given}» — это ${caseName(gc)}.`, pl: `„${a.given}” to ${caseName(gc)}.` });
  return t({
    ru: `«${a.given}» — такой формы нет среди известных форм слова «${slot.lemma}».`,
    pl: `„${a.given}” — nie ma takiej formy wśród znanych form słowa „${slot.lemma}”.`,
  });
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
  // Хоть одно слово в другом падеже — ошибка выбора падежа; иначе ошибка (если есть) — в форме
  const caseError = [attempt, adjA].some((a) => a && !a.correct && a.givenCategory && a.givenCategory !== ex.slot.case);
  return (
    <div className={`space-y-4 rounded-xl border p-5 ${ok ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'}`}>
      <div className="flex items-baseline justify-between gap-4">
        <div className={`text-lg font-semibold ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
          {ok
            ? t({ ru: '✓ Верно', pl: '✓ Dobrze' })
            : attempt.correct || adjA?.correct
              ? t({ ru: '½ Одно слово верно', pl: '½ Jedno słowo dobrze' })
              : t({ ru: '✗ Неверно', pl: '✗ Źle' })}
        </div>
        {ex.slot.exception && (
          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
            {t({ ru: 'Исключение', pl: 'Wyjątek' })}
          </span>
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
                —{' '}
                {slot.pos === 'adj'
                  ? t({ ru: `прилагательное от «${slot.lemma}»`, pl: `przymiotnik od „${slot.lemma}”` })
                  : t({ ru: `существительное от «${slot.lemma}»`, pl: `rzeczownik od „${slot.lemma}”` })}
              </span>
              {note && <div className="text-rose-800">{note}</div>}
            </li>
          );
        })}
      </ul>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}</dt>
        <dd>
          <b>{rows.map((r) => r.slot.answer).join(' ')}</b> — {caseName(ex.slot.case)}, {NUMBER_LABELS[ex.slot.number]},{' '}
          {GENDER_LABELS[ex.slot.gender]}
        </dd>
        {ex.slot.trigger.type !== 'none' && (
          <>
            <dt className="text-slate-500">{t({ ru: 'Почему', pl: 'Dlaczego' })}</dt>
            <dd>
              {TRIGGER_LABELS[ex.slot.trigger.type]} <mark className="rounded bg-amber-200 px-1">{ex.slot.trigger.word}</mark>
            </dd>
          </>
        )}
        <dt className="text-slate-500">{t({ ru: 'Перевод', pl: 'Tłumaczenie' })}</dt>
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

      <ReferenceLink c={ex.slot.case} slot={ex.slot} formError={!ok && !caseError} />

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        {t({ ru: 'Дальше', pl: 'Dalej' })} <span className="ml-1 text-xs text-slate-400">Enter</span>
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
  // Падеж выбран верно, но форма не та → ссылка на окончания, а не на «Когда ставить»
  let formError = false;
  if (!attempt.correct) {
    if (agreement && noun) {
      wrongNote = agreementNote(attempt.given, noun);
      formError = true;
    } else if (ex.mode === 'choose-form') {
      const opt = ex.options.find((o) => o.form === attempt.given);
      formError = opt?.case === slot.case;
      if (opt)
        wrongNote = `${t({ ru: `«${opt.form}» — это`, pl: `„${opt.form}” to` })} ${caseName(opt.case)}, ${NUMBER_LABELS[opt.number]}${
          opt.variant ? `, ${VARIANT_LABELS[opt.variant]}` : ''
        }`;
    } else if (ex.mode === 'find-error' && attempt.tags.includes('error-missed')) {
      const wc = `${caseName(ex.wrong.case)}, ${NUMBER_LABELS[ex.wrong.number]}`;
      wrongNote = t({
        ru: `«${attempt.given}» стоит правильно. Ошибка была в слове «${ex.wrong.form}» — это ${wc}, а нужна форма «${slot.answer}».`,
        pl: `„${attempt.given}” jest poprawne. Błąd był w słowie „${ex.wrong.form}” — to ${wc}, a potrzebna jest forma „${slot.answer}”.`,
      });
    } else if (ex.mode === 'type-form' || ex.mode === 'find-error') {
      const gc = attempt.givenCategory as Case | undefined;
      formError = !!attempt.diacriticOnly || !gc || gc === slot.case;
      wrongNote = attempt.diacriticOnly
        ? t(DIACRITIC_NOTE)
        : gc
          ? t({ ru: `«${attempt.given}» — это ${caseName(gc)}`, pl: `„${attempt.given}” to ${caseName(gc)}` })
          : t({
              ru: `«${attempt.given}» — такой формы нет среди известных форм этого слова`,
              pl: `„${attempt.given}” — nie ma takiej formy wśród znanych form tego słowa`,
            });
    } else {
      wrongNote = t({
        ru: `Ты выбрал ${caseName(attempt.given as Case)}`,
        pl: `Wybrano: ${caseName(attempt.given as Case)}`,
      });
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
          {attempt.correct ? t({ ru: '✓ Верно', pl: '✓ Dobrze' }) : t({ ru: '✗ Неверно', pl: '✗ Źle' })}
        </div>
        {slot.exception && (
          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
            {t({ ru: 'Исключение', pl: 'Wyjątek' })}
          </span>
        )}
      </div>

      {wrongNote && <p className="text-rose-800">{wrongNote}</p>}

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}</dt>
        <dd>
          <b>{slot.answer}</b> — {caseName(slot.case)}, {NUMBER_LABELS[slot.number]}
          <span className="text-slate-500"> · {t({ ru: `от «${slot.lemma}»`, pl: `od „${slot.lemma}”` })}</span>
        </dd>
        {noun && (
          <>
            <dt className="text-slate-500">{t({ ru: 'Согласуется с', pl: 'Uzgadnia się z' })}</dt>
            <dd>
              {noun.answer} <span className="text-slate-500">— {GENDER_LABELS[noun.gender]}, {NUMBER_LABELS[noun.number]}</span>
            </dd>
          </>
        )}
        {slot.trigger.type !== 'none' && (
          <>
            <dt className="text-slate-500">{t({ ru: 'Почему', pl: 'Dlaczego' })}</dt>
            <dd>
              {TRIGGER_LABELS[slot.trigger.type]} <mark className="rounded bg-amber-200 px-1">{slot.trigger.word}</mark>
            </dd>
          </>
        )}
        <dt className="text-slate-500">{t({ ru: 'Перевод', pl: 'Tłumaczenie' })}</dt>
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

      <ReferenceLink c={slot.case} slot={slot} formError={formError} />

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        {t({ ru: 'Дальше', pl: 'Dalej' })} <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}
