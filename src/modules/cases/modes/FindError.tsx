import { useState } from 'react';
import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { adjectives, lexemes } from '../data';
import { NUMBER_LABELS } from '../labels';
import { gradeFindError, type FindErrorExercise } from '../exercises';
import { useNumberRetry } from '../ui/NumberRetry';
import { t } from '../../../core/i18n';

type Token = { text: string; word: boolean; isError: boolean };

/** Разбивает предложение на слова и разделители; в целевой слот подставлена неверная форма. */
function tokenize(ex: FindErrorExercise): Token[] {
  const out: Token[] = [];
  for (const part of ex.sentence.text.split(/(\{\d+\})/)) {
    const m = part.match(/^\{(\d+)\}$/);
    if (m) {
      const idx = Number(m[1]);
      const isError = idx === ex.slotIdx;
      out.push({ text: isError ? ex.wrong.form : (ex.sentence.slots[idx]?.answer ?? ''), word: true, isError });
      continue;
    }
    for (const piece of part.split(/([\p{L}-]+)/u))
      if (piece) out.push({ text: piece, word: /\p{L}/u.test(piece), isError: false });
  }
  return out;
}

export function FindError({
  ex,
  attempt,
  onAnswer,
}: {
  ex: FindErrorExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const [found, setFound] = useState(false);
  const [missedIdx, setMissedIdx] = useState<number | null>(null);
  const tokens = tokenize(ex);
  const answered = attempt !== null;
  const retry = useNumberRetry(ex, ex.slot.number);

  const click = (t: Token, i: number) => {
    if (answered || found) return;
    if (t.isError) setFound(true);
    else {
      setMissedIdx(i);
      onAnswer(gradeFindError(ex, { found: false, clicked: t.text }));
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-2xl leading-loose">
        {tokens.map((t, i) => {
          if (!t.word) return <span key={i}>{t.text}</span>;
          if (t.isError && (found || answered)) {
            const fixedOk = attempt?.correct;
            return (
              <span key={i}>
                <s className="text-rose-600">{t.text}</s>
                {answered && <b className={fixedOk ? 'ml-1 text-emerald-700' : 'ml-1 text-emerald-700'}> {ex.slot.answer}</b>}
              </span>
            );
          }
          const missed = missedIdx === i;
          return (
            <button
              key={i}
              disabled={answered || found}
              onClick={() => click(t, i)}
              className={`rounded px-0.5 transition ${
                missed
                  ? 'bg-rose-100 text-rose-700'
                  : answered || found
                    ? ''
                    : 'hover:bg-beak-300/60 hover:underline decoration-dotted'
              }`}
            >
              {t.text}
            </button>
          );
        })}
      </p>

      {!found && !answered && (
        <p className="text-sm text-slate-500">
          {t({
            ru: 'В предложении одно слово стоит в неверной форме. Нажми на него.',
            pl: 'W zdaniu jedno słowo ma złą formę. Kliknij je.',
          })}
        </p>
      )}

      {found && (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">
            {t({ ru: 'Верно, ошибка в слове', pl: 'Dobrze, błąd jest w słowie' })}{' '}
            <b className="text-rose-600">{ex.wrong.form}</b>.{' '}
            {t({ ru: 'Как правильно', pl: 'Jak poprawnie' })} ({NUMBER_LABELS[ex.slot.number]})?
          </p>
          {!answered && retry.note}
          <TypeAnswer
            disabled={answered}
            state={attempt ? (attempt.correct ? 'correct' : 'wrong') : undefined}
            onSubmit={(v) =>
              retry.guard(v, () => onAnswer(gradeFindError(ex, { found: true, clicked: ex.wrong.form, typed: v }, { lexemes, adjectives })))
            }
          />
        </div>
      )}
    </div>
  );
}
