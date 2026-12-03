import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { PinnedButton } from '../../../ui/PastView';
import { dialogPrefs } from '../activeSession';
import {
  acceptTypo,
  canAcceptTypo,
  gradeGap,
  gradeTyped,
  isTypoAccepted,
  undoTypo,
  type GapExercise,
  type GapOption,
} from '../play';
import type { Dialog } from '../types';
import { Feed } from './Feed';
import { TypedGap } from './TypedGap';
import { t } from '../../../core/i18n';

/** Сколько реплик показать при старте: начало — первая реплика; продолжение — до текущего пропуска включительно. */
function initialCount(exercises: GapExercise[], answered: number): number {
  if (!answered) return 1;
  const cur = exercises[answered];
  return cur ? cur.lineIdx + 1 : exercises[answered - 1].lineIdx + 1;
}

/**
 * Прохождение диалога (SPEC §13.3): реплики по одной до пропуска, на пропуске — задание и
 * 4 варианта («Выбор») или поле ввода («Ввод»); после ответа — пояснение и дальше.
 * Каждый ответ — Attempt (через useSession).
 */
export function DialogPlay({
  dialog,
  exercises,
  initialAttempts = [],
  onProgress,
  onFinish,
  onQuit,
}: {
  dialog: Dialog;
  exercises: GapExercise[];
  initialAttempts?: Attempt[];
  onProgress: (attempts: Attempt[]) => void;
  onFinish: (attempts: Attempt[]) => void;
  onQuit: () => void;
}) {
  const s = useSession(exercises, initialAttempts);
  const { attempts, current, item, answer, next, finished, amend } = s;
  const [count, setCount] = useState(() => initialCount(exercises, initialAttempts.length));
  const [showRu, setShowRu] = useState(() => dialogPrefs.load().showRu);
  const total = dialog.lines.length;
  const typing = item?.mode === 'type-line';

  const answers = useMemo(() => new Map(attempts.map((a, i) => [exercises[i].lineIdx, a])), [attempts, exercises]);
  // пропуск, на котором сейчас стоим: показан, но ещё не отвечен
  const activeGap = item && count > item.lineIdx ? item.lineIdx : undefined;
  const choosing = activeGap !== undefined && !current;
  // всё показано и все пропуски отвечены (последний — может быть только что, ещё до «Дальше»)
  const done = count >= total && (finished || (!!current && s.index === exercises.length - 1));
  // кнопка есть, пока опечатку можно засчитать или отменить
  const typoOffer = !!current && (canAcceptTypo(current) || isTypoAccepted(current));

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  useEffect(() => {
    if (attempts !== initialAttempts) onProgressRef.current(attempts);
  }, [attempts, initialAttempts]);

  const choose = useCallback(
    (o: GapOption) => {
      if (!item || !choosing) return;
      answer(gradeGap(dialog, item, o));
    },
    [item, choosing, answer, dialog],
  );

  const submitTyped = useCallback(
    (given: string, hinted: boolean) => {
      if (!item || !choosing) return;
      answer(gradeTyped(dialog, item, given, hinted));
    },
    [item, choosing, answer, dialog],
  );

  const toggleTypo = useCallback(() => {
    if (!current || !typoOffer) return;
    amend(isTypoAccepted(current) ? undoTypo : acceptTypo);
  }, [current, typoOffer, amend]);

  const advance = useCallback(() => {
    if (choosing) return;
    if (done) return onFinish(attempts);
    if (current) {
      next();
      setCount((c) => Math.min(total, c + 1));
      return;
    }
    if (count < total) setCount((c) => c + 1);
  }, [choosing, done, current, next, count, total, onFinish, attempts]);

  // Enter / пробел — дальше; 1–4 — вариант («Выбор»); Z — засчитать опечатку («Ввод»)
  useEffect(() => {
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since || e.ctrlKey || e.metaKey || e.altKey) return;
      if (choosing) {
        if (typing || !item) return;
        const n = Number(e.key);
        if (n >= 1 && n <= item.options.length) {
          e.preventDefault();
          choose(item.options[n - 1]);
        }
        return;
      }
      if ((e.key === 'z' || e.key === 'Z') && typoOffer) {
        e.preventDefault();
        toggleTypo();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choosing, typing, item, choose, advance, typoOffer, toggleTypo]);

  // новая реплика, задание или ответ — прокрутить вниз
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' });
  }, [count, current]);

  const toggleRu = () => {
    const v = !showRu;
    setShowRu(v);
    dialogPrefs.save({ ...dialogPrefs.load(), showRu: v });
  };

  const correctSoFar = attempts.filter((a) => a.correct).length;
  const gap = item ? dialog.lines[item.lineIdx] : undefined;
  const label = done ? t({ ru: 'Итог →', pl: 'Podsumowanie →' }) : t({ ru: 'Дальше →', pl: 'Dalej →' });
  // задание видно, пока отвечаешь, и в «Вводе» — до перехода дальше (рядом с проверкой)
  const showTask = !!item && !!gap?.gap && activeGap !== undefined && (choosing || typing);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-slate-500">
          <span className="whitespace-nowrap">
            <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">
              {typing ? t({ ru: 'Ввод', pl: 'Wpisywanie' }) : t({ ru: 'Выбор', pl: 'Wybór' })}
            </span>
            {t({ ru: `Пропуски: ${attempts.length} из ${exercises.length}`, pl: `Luki: ${attempts.length} z ${exercises.length}` })}
          </span>
          <span className="flex items-center gap-3 sm:gap-4">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input type="checkbox" checked={showRu} onChange={toggleRu} className="accent-brand-600" />
              {t({ ru: 'Переводы', pl: 'Tłumaczenia' })}
            </label>
            <span className="whitespace-nowrap">
              {t({ ru: 'Верно', pl: 'Dobrze' })}: {correctSoFar}
            </span>
            <button onClick={onQuit} className="hover:text-slate-900">
              {t({ ru: 'Завершить', pl: 'Zakończ' })}
            </button>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${(count / total) * 100}%` }} />
        </div>
      </div>

      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{dialog.title}</h2>
        {dialog.setting && <p className="text-sm text-slate-500">{dialog.setting}</p>}
      </div>

      <Feed
        dialog={dialog}
        count={count}
        answers={answers}
        activeGap={activeGap}
        showRu={showRu}
        openRu={current ? item?.lineIdx : undefined}
      />

      {showTask && gap && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
          <span className="font-semibold">{dialog.roles[gap.who].name}:</span> {gap.gap!.task}
        </div>
      )}

      {choosing && item && !typing && (
        <div className="space-y-2">
          {item.options.map((o, i) => (
            <button
              key={o.text}
              onClick={() => choose(o)}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-brand-500 hover:shadow-sm"
            >
              <span className="mt-0.5 hidden rounded bg-slate-100 px-1.5 text-xs text-slate-500 sm:inline">{i + 1}</span>
              <span>{o.text}</span>
            </button>
          ))}
        </div>
      )}

      {typing && item && activeGap !== undefined && (
        <TypedGap
          key={item.key}
          dialog={dialog}
          ex={item}
          attempt={current}
          onSubmit={submitTyped}
          typoOffer={typoOffer}
          onToggleTypo={toggleTypo}
        />
      )}

      {!choosing && (
        <div className="hidden justify-end sm:flex">
          <button onClick={advance} className="rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
            {label}
          </button>
        </div>
      )}
      {!choosing && (
        <PinnedButton onClick={advance} className="bg-brand-600 text-white active:bg-brand-700">
          {label}
        </PinnedButton>
      )}
      <div ref={endRef} />
    </div>
  );
}
