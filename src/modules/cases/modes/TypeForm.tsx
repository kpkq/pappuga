import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { adjectives, lexemes } from '../data';
import { gradeTypeForm, pairOrder, type TypeFormExercise } from '../exercises';
import type { Slot } from '../types';
import { NumberHint, SentenceView } from '../ui/SentenceView';
import { useNumberRetry } from '../ui/NumberRetry';
import { t } from '../../../core/i18n';

/** Пропуск с леммой до ответа, после — ответ (и зачёркнутый неверный ввод). */
function Gap({ slot, attempt }: { slot: Slot; attempt: Attempt | undefined | null }) {
  if (!attempt)
    return (
      <span className="inline-block min-w-24 border-b-2 border-slate-400 text-center text-base text-slate-400">
        {slot.lemma}
      </span>
    );
  if (attempt.correct) return <b className="text-emerald-700">{slot.answer}</b>;
  return (
    <>
      <s className="text-rose-600">{attempt.given || '—'}</s> <b className="text-emerald-700">{slot.answer}</b>
    </>
  );
}

export function TypeForm({
  ex,
  attempt,
  onAnswer,
}: {
  ex: TypeFormExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const pair = ex.pair;
  const retry = useNumberRetry(ex, ex.slot.number);
  const ok = attempt && attempt.correct && (attempt.parts ?? []).every((p) => p.correct);
  const order = pairOrder(ex);
  const lemmas = order.map((w) => (w === 'adj' ? pair!.slot.lemma : ex.slot.lemma));

  return (
    <div className="space-y-6">
      <SentenceView
        sentence={ex.sentence}
        slotIdx={ex.slotIdx}
        active={<Gap slot={ex.slot} attempt={attempt} />}
        pair={pair && { slotIdx: pair.slotIdx, active: <Gap slot={pair.slot} attempt={attempt?.parts?.[0] ?? (attempt ? null : undefined)} /> }}
        highlightTrigger={attempt !== null}
      />
      {pair ? (
        <p className="text-sm text-slate-500">
          {t({ ru: 'Впиши оба слова через пробел, по порядку', pl: 'Wpisz oba słowa ze spacją, po kolei' })}: <b>{lemmas.join(' + ')}</b>
          <NumberHint number={ex.slot.number} />
        </p>
      ) : (
        <p className="text-sm text-slate-500">
          {t({ ru: 'Напиши нужную форму слова', pl: 'Napisz właściwą formę słowa' })} <b>{ex.slot.lemma}</b>
          <NumberHint number={ex.slot.number} />
        </p>
      )}
      {!attempt && retry.note}
      <TypeAnswer
        disabled={attempt !== null}
        state={attempt ? (ok ? 'correct' : 'wrong') : undefined}
        placeholder={pair ? t({ ru: 'Введи оба слова…', pl: 'Wpisz oba słowa…' }) : undefined}
        onSubmit={(v) => retry.guard(v, () => onAnswer(gradeTypeForm(ex, v, { lexemes, adjectives })))}
      />
    </div>
  );
}
