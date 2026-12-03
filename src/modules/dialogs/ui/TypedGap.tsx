import { useState } from 'react';
import type { Attempt } from '../../../core/types';
import { DiffText } from '../../../ui/DiffText';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { normalize } from '../../chunks/check';
import { hintMask, maxHintLevel } from '../../chunks/exercises';
import { HINTED, isTypoAccepted, type GapExercise } from '../play';
import type { Dialog } from '../types';
import { whyOf } from './Feed';

/**
 * Режим «Ввод» на пропуске (SPEC §13.3): поле ввода, лампочка (ещё одна буква в каждом слове),
 * после ответа — подсветка различий, пояснение ловушки и «Засчитать опечатку» при отличии в один символ.
 */
export function TypedGap({
  dialog,
  ex,
  attempt,
  onSubmit,
  typoOffer,
  onToggleTypo,
}: {
  dialog: Dialog;
  ex: GapExercise;
  attempt: Attempt | null;
  onSubmit: (given: string, hinted: boolean) => void;
  typoOffer: boolean;
  onToggleTypo: () => void;
}) {
  const source = dialog.lines[ex.lineIdx].text;
  const max = maxHintLevel(source);
  const [level, setLevel] = useState(0);
  const mask = hintMask(source, level);
  const why = attempt && !attempt.correct ? whyOf(dialog, attempt) : undefined;
  const typo = !!attempt && isTypoAccepted(attempt);

  return (
    <div className="space-y-3">
      {!attempt && (
        <div className="flex items-start gap-3">
          <button
            onClick={() => setLevel((l) => Math.min(max, l + 1))}
            disabled={level >= max}
            className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:border-slate-400 disabled:opacity-40"
            title="Открыть ещё одну букву в каждом слове"
          >
            💡 Подсказка
          </button>
          {mask && <span className="pt-1 font-mono tracking-wide text-slate-600">{mask}</span>}
        </div>
      )}

      <TypeAnswer
        disabled={!!attempt}
        state={attempt ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        onSubmit={(v) => onSubmit(v, level > 0)}
        placeholder="Напиши реплику…"
      />

      {attempt && !attempt.correct && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          {/* как у чанков: регистр и пунктуация ошибкой не подсвечиваются */}
          <DiffText given={normalize(attempt.given)} expected={normalize(attempt.expected)} />
          {why && <p className="text-sm text-slate-600">{why}</p>}
          {typoOffer && (
            <div className="flex flex-wrap items-center gap-3">
              {typo ? (
                <>
                  <span className="text-sm text-slate-700">Опечатка засчитана — ошибкой не считается, но и верным не записано.</span>
                  <button onClick={onToggleTypo} className="text-sm text-slate-500 underline hover:text-slate-800">
                    Отменить
                  </button>
                </>
              ) : (
                <>
                  <span className="text-sm text-slate-600">Отличие в один символ.</span>
                  <button
                    onClick={onToggleTypo}
                    className="rounded-lg border border-beak-400 bg-beak-300/40 px-3 py-1.5 text-sm font-medium hover:bg-beak-300/70"
                  >
                    Засчитать опечатку <span className="hidden text-slate-500 sm:inline">(Z)</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {attempt?.tags.includes(HINTED) && <p className="text-sm text-slate-500">💡 с подсказкой</p>}
    </div>
  );
}
