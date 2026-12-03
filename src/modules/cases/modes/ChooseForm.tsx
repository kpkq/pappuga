import { useEffect } from 'react';
import type { Attempt } from '../../../core/types';
import type { AttemptDraft } from '../../../core/session/useSession';
import { gradeChooseForm, gradeChooseFormPair, pairOrder, type ChooseFormExercise, type PairOption } from '../exercises';
import { Blank, NumberHint, SentenceView } from '../ui/SentenceView';
import { t } from '../../../core/i18n';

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
  const pairOpts = ex.pairOptions;

  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (pairOpts) {
        if (n >= 1 && n <= pairOpts.length) onAnswer(gradeChooseFormPair(ex, pairOpts[n - 1]));
      } else if (n >= 1 && n <= ex.options.length) onAnswer(gradeChooseForm(ex, ex.options[n - 1]));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ex, answered, onAnswer, pairOpts]);

  if (pairOpts && ex.pair) return <ChoosePair ex={ex} options={pairOpts} attempt={attempt} onAnswer={onAnswer} />;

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
        {t({ ru: 'Вставь нужную форму слова', pl: 'Wstaw właściwą formę słowa' })} <b>{ex.slot.lemma}</b>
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

const phraseOf = (ex: ChooseFormExercise, o: PairOption) =>
  pairOrder(ex)
    .map((w) => (w === 'adj' ? o.adj.form : o.noun.form))
    .join(' ');

/** «Выбери форму» для пары: варианты — словосочетания целиком. */
function ChoosePair({
  ex,
  options,
  attempt,
  onAnswer,
}: {
  ex: ChooseFormExercise;
  options: PairOption[];
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const pair = ex.pair!;
  const answered = attempt !== null;
  const adjAttempt = attempt?.parts?.[0];
  const word = (answer: string, given: string | undefined, correct: boolean | undefined) =>
    !answered ? (
      <Blank />
    ) : correct ? (
      <b className="text-emerald-700">{answer}</b>
    ) : (
      <>
        <s className="text-rose-600">{given}</s> <b className="text-emerald-700">{answer}</b>
      </>
    );
  const chosen = attempt && options.find((o) => o.noun.form === attempt.given && o.adj.form === adjAttempt?.given);

  return (
    <div className="space-y-6">
      <SentenceView
        sentence={ex.sentence}
        slotIdx={ex.slotIdx}
        active={word(ex.slot.answer, attempt?.given, attempt?.correct)}
        pair={{ slotIdx: pair.slotIdx, active: word(pair.slot.answer, adjAttempt?.given, adjAttempt?.correct) }}
        highlightTrigger={answered}
      />
      <p className="text-sm text-slate-500">
        {t({ ru: 'Выбери словосочетание', pl: 'Wybierz związek wyrazowy' })}: <b>{pairOrder(ex).map((w) => (w === 'adj' ? pair.slot.lemma : ex.slot.lemma)).join(' + ')}</b>
        <NumberHint number={ex.slot.number} />
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((o, i) => {
          const right = o.noun.correct && o.adj.correct;
          let cls = 'border-slate-200 bg-white hover:border-slate-400';
          if (answered) {
            if (right) cls = 'border-emerald-500 bg-emerald-50';
            else if (o === chosen) cls = 'border-rose-500 bg-rose-50';
            else cls = 'border-slate-200 bg-white opacity-50';
          }
          const text = phraseOf(ex, o);
          return (
            <button
              key={text}
              disabled={answered}
              onClick={() => onAnswer(gradeChooseFormPair(ex, o))}
              className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-lg transition ${cls}`}
            >
              <span className="text-xs text-slate-400">{i + 1}</span>
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
