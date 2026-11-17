import { useEffect } from 'react';
import type { Attempt } from '../../../core/types';
import { DiffText } from '../../../ui/DiffText';
import { isNearMiss, normalize } from '../check';
import { isSelfAccepted, type ChunkExercise } from '../exercises';
import { ERROR_KIND_LABELS } from '../labels';
import type { ChunkErrorKind, TypedErrorKind } from '../types';
import { ChunkDetails } from './ChunkCard';

/**
 * Обратная связь. Для ввода при ошибке — подсветка различий и «Я прав — засчитать» (клавиша Z),
 * которое правит ту же попытку; отменить можно до «Дальше».
 */
export function ChunkFeedback({
  ex,
  attempt,
  onNext,
  onSelfAccept,
  onUndo,
  known,
  onToggleKnown,
  readOnly = false,
}: {
  ex: ChunkExercise;
  attempt: Attempt;
  onNext: () => void;
  onSelfAccept: () => void;
  onUndo: () => void;
  /** Чанк отмечен «Уже знаю» */
  known: boolean;
  onToggleKnown: () => void;
  /** Просмотр прошлого задания: «Засчитать» и «Отменить» недоступны */
  readOnly?: boolean;
}) {
  const typed = ex.mode !== 'recognize';
  const accepted = isSelfAccepted(attempt);
  const kind = attempt.givenCategory as ChunkErrorKind | undefined;
  const canAccept = typed && !attempt.correct && !readOnly;
  const canUndo = accepted && !readOnly;

  useEffect(() => {
    if (!typed || (!canAccept && !canUndo)) return;
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since || e.code !== 'KeyZ' || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (canUndo) onUndo();
      else onSelfAccept();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typed, canAccept, canUndo, onSelfAccept, onUndo]);

  const near = !attempt.correct && isNearMiss(kind as TypedErrorKind);
  const tone = accepted
    ? 'border-emerald-300 bg-emerald-50'
    : attempt.correct
      ? 'border-emerald-300 bg-emerald-50'
      : near
        ? 'border-beak-300 bg-beak-300/30'
        : 'border-rose-300 bg-rose-50';

  return (
    <div className={`space-y-4 rounded-xl border p-5 ${tone}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-lg font-semibold">
          {accepted ? (
            <span className="text-emerald-800">✓ Засчитано вручную</span>
          ) : attempt.correct ? (
            <span className="text-emerald-800">
              ✓ Верно
              {attempt.diacriticOnly && (
                <span className="ml-2 text-sm font-normal text-slate-600">— засчитано, но проверь диакритику</span>
              )}
            </span>
          ) : near ? (
            <span className="text-slate-900">Почти верно</span>
          ) : (
            <span className="text-rose-800">✗ Неверно</span>
          )}
          {kind && !attempt.correct && (
            <span className="ml-2 text-sm font-normal text-slate-600">— {ERROR_KIND_LABELS[kind]}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canAccept && (
            <button
              onClick={onSelfAccept}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:border-emerald-500 hover:text-emerald-800"
              title="Ответ по сути верный (опечатка или другой правильный вариант) — засчитать"
            >
              Я прав — засчитать <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
            </button>
          )}
          {canUndo && (
            <button
              onClick={onUndo}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:border-slate-500"
            >
              Отменить <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
            </button>
          )}
          <button
            onClick={onNext}
            className="hidden rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700 sm:block"
          >
            Дальше <span className="ml-1 text-sm opacity-70">Enter</span>
          </button>
        </div>
      </div>

      {/* регистр и пунктуация при проверке не важны — не подсвечиваем их как ошибку */}
      {typed && (!attempt.correct || accepted || attempt.diacriticOnly) && (
        <DiffText given={normalize(attempt.given)} expected={normalize(attempt.expected)} />
      )}
      {!typed && !attempt.correct && (
        <p>
          Правильно: <b lang="pl">{ex.chunk.pl}</b>
        </p>
      )}
      {accepted && (
        <p className="text-xs text-slate-500">
          Ответ засчитан как верный, а то, что ты ввёл, сохранено — потом такие варианты можно добавить в допустимые.
        </p>
      )}

      <div className="border-t border-slate-200/70 pt-4">
        <ChunkDetails chunk={ex.chunk} />
      </div>

      <div className="text-sm">
        {known ? (
          <span className="text-slate-600">
            ✓ Эта фраза больше не будет попадаться.{' '}
            <button onClick={onToggleKnown} className="text-brand-700 hover:underline">
              Вернуть
            </button>
          </span>
        ) : (
          <button
            onClick={onToggleKnown}
            className="text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
            title="Фраза больше не будет попадаться в тренировках. Вернуть можно в настройке подхода."
          >
            Уже знаю — не показывать
          </button>
        )}
      </div>
    </div>
  );
}
