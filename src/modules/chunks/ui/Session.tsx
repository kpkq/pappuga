import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { MODE_INFO, selfAccept, undoSelfAccept, type ChunkExercise } from '../exercises';
import { Recognize } from '../modes/Recognize';
import { Typed } from '../modes/Typed';
import { ChunkFeedback } from './ChunkFeedback';
import { Intro } from './Intro';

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
    if (!current) return;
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
  }, [current, next]);

  useEffect(() => {
    if (s.index > 0) window.scrollTo({ top: 0 });
  }, [s.index]);

  const accept = useCallback(() => amend(selfAccept), [amend]);
  const undo = useCallback(() => amend(undoSelfAccept), [amend]);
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

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">
              {showIntro ? 'Знакомство' : MODE_INFO[ex.mode].title}
            </span>
            Вопрос {s.index + 1} из {s.total}
          </span>
          <span className="flex items-center gap-4">
            <span>Верно: {correctSoFar}</span>
            <button onClick={onQuit} className="hover:text-slate-900">
              Завершить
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
          {ex.mode === 'recognize' ? (
            <Recognize key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />
          ) : (
            <Typed key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />
          )}
          {current && (
            <ChunkFeedback
              ex={ex}
              attempt={current}
              onNext={next}
              onSelfAccept={accept}
              onUndo={undo}
              known={known.has(ex.chunk.id)}
              onToggleKnown={() =>
                known.has(ex.chunk.id) ? onUnmarkKnown(ex.chunk.id) : onMarkKnown(ex.chunk.id)
              }
            />
          )}
        </>
      )}

      {/* Телефон: «Дальше» закреплена внизу экрана */}
      {current && (
        <>
          <div className="h-20 sm:hidden" aria-hidden="true" />
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
            <button
              onClick={next}
              className={`w-full rounded-xl py-3.5 text-lg font-semibold text-white ${
                current.correct ? 'bg-brand-600 active:bg-brand-700' : 'bg-slate-900 active:bg-slate-700'
              }`}
            >
              Дальше →
            </button>
          </div>
        </>
      )}
    </div>
  );
}
