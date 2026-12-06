import { useCallback, useEffect, useRef, useState } from 'react';
import { usePastView } from '../../../core/session/usePastView';
import { useSession } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { useAutoAdvance } from '../../../ui/prefs';
import { BackButton, PastViewBar, PastViewPinned, PinnedButton } from '../../../ui/PastView';
import { MODE_INFO, selfAccept, undoSelfAccept, type ChunkExercise } from '../exercises';
import { acceptTypo, undoTypo } from '../../../core/typo';
import { Typed } from '../modes/Typed';
import { ChunkFeedback } from './ChunkFeedback';
import { Intro } from './Intro';
import { t } from '../../../core/i18n';

const noop = () => {};

export function ChunkSession({
  exercises,
  initialAttempts = [],
  onProgress,
  onFinish,
  onQuit,
  known,
  onMarkKnown,
  onUnmarkKnown,
}: {
  exercises: ChunkExercise[];
  initialAttempts?: Attempt[];
  /** После каждого ответа и пропуска — чтобы сохранить незаконченный подход */
  onProgress?: (attempts: Attempt[], exercises: ChunkExercise[]) => void;
  onFinish: (attempts: Attempt[], exercises: ChunkExercise[]) => void;
  onQuit: () => void;
  known: ReadonlySet<string>;
  onMarkKnown: (chunkId: string) => void;
  onUnmarkKnown: (chunkId: string) => void;
}) {
  // «Уже знаю» на карточке знакомства убирает задание из подхода — список может сокращаться
  const [items, setItems] = useState(exercises);
  const s = useSession(items, initialAttempts);
  const { next, current, finished, attempts, amend } = s;
  // по какому индексу карточка знакомства уже просмотрена
  const [introSeen, setIntroSeen] = useState(-1);
  // «Уже знаю» убирает только текущее (неотвеченное) задание, так что attempts[i] — по-прежнему ответ на items[i]
  const past = usePastView(attempts.length, s.index);
  const { viewIdx, reviewing } = past;

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  useEffect(() => {
    // новые ответы, «Засчитать» (та же длина, другое содержимое) и пропуски — сохраняем
    if ((attempts !== initialAttempts || items !== exercises) && attempts.length >= initialAttempts.length)
      onProgressRef.current?.(attempts, items);
  }, [attempts, initialAttempts, items, exercises]);

  useEffect(() => {
    if (finished) onFinish(attempts, items);
  }, [finished, attempts, items, onFinish]);

  useEffect(() => {
    if (!current || reviewing) return;
    // Enter, которым отправили ответ, может долететь уже после подписки — игнорируем старые события
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, next, reviewing]);

  useAutoAdvance(!!current?.correct && !reviewing, next);

  useEffect(() => {
    if (s.index > 0 || viewIdx !== null) window.scrollTo({ top: 0 });
  }, [s.index, viewIdx]);

  const accept = useCallback(() => amend(selfAccept), [amend]);
  const acceptT = useCallback(() => amend(acceptTypo), [amend]);
  // отмена снимает любое засчитывание: «Я прав» или опечатку
  const undo = useCallback(() => amend((a) => undoTypo(undoSelfAccept(a))), [amend]);
  const index = s.index;
  const doneIntro = useCallback(() => setIntroSeen(index), [index]);
  const skipKnown = useCallback(() => {
    const id = items[index]?.chunk.id;
    if (!id) return;
    onMarkKnown(id);
    setItems((list) => list.filter((_, i) => i !== index));
  }, [items, index, onMarkKnown]);

  const ex = s.item;
  if (!ex) return null;
  const showIntro = ex.intro && introSeen !== s.index && !current;
  const correctSoFar = attempts.filter((a) => a.correct).length;

  if (viewIdx !== null) {
    const pastEx = items[viewIdx];
    const pastAttempt = attempts[viewIdx];
    if (pastEx && pastAttempt) {
      const pastKnown = known.has(pastEx.chunk.id);
      return (
        <div className="space-y-8">
          <PastViewBar nav={past} label={`${t({ ru: 'Просмотр · вопрос', pl: 'Podgląd · pytanie' })} ${viewIdx + 1} · ${MODE_INFO[pastEx.mode].title}`} />
          <Typed key={`past-${viewIdx}`} ex={pastEx} attempt={pastAttempt} onAnswer={noop} />
          <ChunkFeedback
            ex={pastEx}
            attempt={pastAttempt}
            onNext={past.forward}
            onSelfAccept={noop}
            onAcceptTypo={noop}
            onUndo={noop}
            readOnly
            known={pastKnown}
            onToggleKnown={() => (pastKnown ? onUnmarkKnown(pastEx.chunk.id) : onMarkKnown(pastEx.chunk.id))}
          />
          <PastViewPinned nav={past} />
        </div>
      );
    }
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">
              {showIntro ? t({ ru: 'Знакомство', pl: 'Zapoznanie' }) : MODE_INFO[ex.mode].title}
            </span>
            {t({ ru: `Вопрос ${s.index + 1} из ${s.total}`, pl: `Pytanie ${s.index + 1} z ${s.total}` })}
          </span>
          <span className="flex items-center gap-3 sm:gap-4">
            <BackButton onClick={past.back} disabled={!past.canBack} />
            <span>
              {t({ ru: 'Верно', pl: 'Dobrze' })}: {correctSoFar}
            </span>
            <button onClick={onQuit} className="hover:text-slate-900">
              {t({ ru: 'Завершить', pl: 'Zakończ' })}
            </button>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-brand-600 transition-all"
            style={{ width: `${((s.index + (current ? 1 : 0)) / s.total) * 100}%` }}
          />
        </div>
      </div>

      {showIntro ? (
        <Intro key={`intro:${ex.key}`} chunk={ex.chunk} onDone={doneIntro} onKnown={skipKnown} />
      ) : (
        <>
          <Typed key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />
          {current && (
            <ChunkFeedback
              ex={ex}
              attempt={current}
              onNext={next}
              onSelfAccept={accept}
              onAcceptTypo={acceptT}
              onUndo={undo}
              known={known.has(ex.chunk.id)}
              onToggleKnown={() =>
                known.has(ex.chunk.id) ? onUnmarkKnown(ex.chunk.id) : onMarkKnown(ex.chunk.id)
              }
            />
          )}
        </>
      )}

      {current && (
        <PinnedButton
          onClick={next}
          className={`text-white ${current.correct ? 'bg-brand-600 active:bg-brand-700' : 'bg-slate-900 active:bg-slate-700'}`}
        >
          {t({ ru: 'Дальше →', pl: 'Dalej →' })}
        </PinnedButton>
      )}
    </div>
  );
}
