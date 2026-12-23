import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import { pairOrder, type SentenceExercise } from '../exercises';
import { caseName, GENDER_LABELS, NUMBER_LABELS, TRIGGER_LABELS, VARIANT_LABELS } from '../labels';
import type { Case, Slot } from '../types';
import { ReferenceLink } from './ReferenceLink';
import type { TypoProps } from './Session';
import { TYPO_TITLE, TYPO_TONE, TypoButton, TypoDiff, typoState } from '../../../ui/TypoAccept';
import { t } from '../../../core/i18n';

/** Почему неверно, если ответ отличается одной буквой или только диакритикой. */
const nearNote = (a: Attempt): string | null =>
  a.typo
    ? t({ ru: 'Одна буква не та — похоже на опечатку.', pl: 'Jedna litera nie ta — wygląda na literówkę.' })
    : a.diacriticOnly
      ? t({
          ru: 'Отличается только польскими буквами, но там, где слово меняется (окончание), — это ошибка формы (ę/e, ą/a…).',
          pl: 'Różni się tylko polskimi literami, ale tam, gdzie słowo się odmienia (końcówka), — to błąd formy (ę/e, ą/a…).',
        })
      : null;

/** Ошибка согласования: падеж верный, но род или число — нет. */
const agreementNote = (given: string, noun: Slot) =>
  t({
    ru: `«${given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${noun.answer}» (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`,
    pl: `„${given}” — przypadek dobry, ale nie ten rodzaj lub liczba: przymiotnik uzgadnia się z „${noun.answer}” (${GENDER_LABELS[noun.gender]}, ${NUMBER_LABELS[noun.number]}).`,
  });

/** То же, когда существительное не в пропуске: ci studenci, chłopcy są zmęczeni. */
const genderNote = (given: string, slot: Slot) => {
  // во мн. ч. важно только «мужчины или все остальные»
  const need =
    slot.number === 'sg'
      ? GENDER_LABELS[slot.gender]
      : slot.gender === 'm-pers'
        ? t({ ru: 'лично-мужская форма (męskoosobowa)', pl: 'forma męskoosobowa' })
        : t({ ru: 'не лично-мужская форма (niemęskoosobowa)', pl: 'forma niemęskoosobowa' });
  return t({
    ru: `«${given}» — падеж верный, но не тот род или число. К «${slot.trigger.word}» нужна ${need}.`,
    pl: `„${given}” — przypadek dobry, ale nie ten rodzaj lub liczba. Do „${slot.trigger.word}” pasuje ${need}.`,
  });
};

/** Почему неверно — для одного слова (используется и в паре). */
function wordNote(slot: Slot, a: Attempt, noun?: Slot): string | null {
  if (a.correct) return null;
  if (a.tags.includes('error-kind:agreement')) return noun ? agreementNote(a.given, noun) : genderNote(a.given, slot);
  const near = nearNote(a);
  if (near) return near;
  const gc = a.givenCategory as Case | undefined;
  if (!a.given) return t({ ru: 'Слово не вписано.', pl: 'Nie wpisano słowa.' });
  if (gc) return t({ ru: `«${a.given}» — это ${caseName(gc)}.`, pl: `„${a.given}” to ${caseName(gc)}.` });
  return t({
    ru: `«${a.given}» — такой формы нет среди известных форм слова «${slot.lemma}».`,
    pl: `„${a.given}” — nie ma takiej formy wśród znanych form słowa „${slot.lemma}”.`,
  });
}

/** Обратная связь парного задания: по строке на каждое слово, правило — одно на двоих. */
function PairFeedback({ ex, attempt, onNext, typo }: { ex: SentenceExercise; attempt: Attempt; onNext: () => void; typo: TypoProps }) {
  const pair = ex.pair!;
  const adjA = attempt.parts?.[0];
  const ok = attempt.correct && !!adjA?.correct;
  const ts = typoState(attempt);
  const rule = rulesById.get(ex.slot.rule);
  const rows: { slot: Slot; a: Attempt | undefined; noun?: Slot }[] = pairOrder(ex).map((w) =>
    w === 'adj' ? { slot: pair.slot, a: adjA, noun: ex.slot } : { slot: ex.slot, a: attempt },
  );
  // Хоть одно слово в другом падеже — ошибка выбора падежа; иначе ошибка (если есть) — в форме
  const caseError = [attempt, adjA].some((a) => a && !a.correct && a.givenCategory && a.givenCategory !== ex.slot.case);
  return (
    <div
      className={`space-y-4 rounded-xl border p-5 ${
        ts && (ts === 'pending' || ok) ? TYPO_TONE[ts] : ok ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`text-lg font-semibold ${ok ? 'text-emerald-700' : ts === 'pending' ? 'text-slate-900' : 'text-rose-700'}`}>
          {ok
            ? ts === 'accepted'
              ? TYPO_TITLE.accepted()
              : t({ ru: '✓ Верно', pl: '✓ Dobrze' })
            : ts === 'pending'
              ? TYPO_TITLE.pending()
              : attempt.correct || adjA?.correct
                ? t({ ru: '½ Одно слово верно', pl: '½ Jedno słowo dobrze' })
                : t({ ru: '✗ Неверно', pl: '✗ Źle' })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ex.slot.exception && (
            <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
              {t({ ru: 'Исключение', pl: 'Wyjątek' })}
            </span>
          )}
          <TypoButton attempt={attempt} onAccept={typo.onAcceptTypo} onUndo={typo.onUndoTypo} readOnly={typo.readOnly} />
        </div>
      </div>
      <TypoDiff attempt={attempt} />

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
  typo,
}: {
  ex: SentenceExercise;
  attempt: Attempt;
  onNext: () => void;
  typo: TypoProps;
}) {
  if (ex.pair) return <PairFeedback ex={ex} attempt={attempt} onNext={onNext} typo={typo} />;
  const ts = typoState(attempt);
  const { slot } = ex;
  const rule = rulesById.get(slot.rule);

  const noun = slot.agreesWith !== undefined ? ex.sentence.slots[slot.agreesWith] : undefined;
  const agreement = attempt.tags.includes('error-kind:agreement');
  // ci panowie, dwaj studenci, bracia są wysocy: форму выбирает слово из текста, а не падеж
  const agreesWithText = !noun && slot.distractors.some((d) => d.gender !== undefined && d.case === slot.case);

  let wrongNote: string | null = null;
  // Падеж выбран верно, но форма не та → ссылка на окончания, а не на «Когда ставить»
  let formError = false;
  if (!attempt.correct) {
    if (agreement && (noun || ex.mode !== 'find-error')) {
      wrongNote = noun ? agreementNote(attempt.given, noun) : genderNote(attempt.given, slot);
      formError = !!noun; // без пары род и есть суть правила — ссылка на ситуацию, а не на окончания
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
      // Опечатка или польские буквы — почти верная форма, то есть ошибка в форме, а не в выборе падежа
      formError = !!nearNote(attempt) || !gc || gc === slot.case;
      wrongNote = nearNote(attempt)
        ? nearNote(attempt)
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
        ts ? TYPO_TONE[ts] : attempt.correct ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className={`text-lg font-semibold ${attempt.correct ? 'text-emerald-700' : ts === 'pending' ? 'text-slate-900' : 'text-rose-700'}`}
        >
          {ts
            ? TYPO_TITLE[ts]()
            : attempt.correct
              ? t({ ru: '✓ Верно', pl: '✓ Dobrze' })
              : t({ ru: '✗ Неверно', pl: '✗ Źle' })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {slot.exception && (
            <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
              {t({ ru: 'Исключение', pl: 'Wyjątek' })}
            </span>
          )}
          <TypoButton attempt={attempt} onAccept={typo.onAcceptTypo} onUndo={typo.onUndoTypo} readOnly={typo.readOnly} />
        </div>
      </div>

      <TypoDiff attempt={attempt} />
      {wrongNote && !ts && <p className="text-rose-800">{wrongNote}</p>}

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}</dt>
        <dd>
          <b>{slot.answer}</b>
          {slot.variants && <> {t({ ru: 'или', pl: 'albo' })} <b>{slot.variants.join(' / ')}</b></>} — {caseName(slot.case)},{' '}
          {NUMBER_LABELS[slot.number]}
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
              {agreesWithText ? t({ ru: 'согласуется с', pl: 'uzgadnia się z' }) : TRIGGER_LABELS[slot.trigger.type]}{' '}
              <mark className="rounded bg-amber-200 px-1">{slot.trigger.word}</mark>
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
