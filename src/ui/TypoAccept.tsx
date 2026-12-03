import { useEffect } from 'react';
import { canAcceptTypo, TYPO_ACCEPTED } from '../core/typo';
import type { Attempt } from '../core/types';
import { DiffText } from './DiffText';
import { t } from '../core/i18n';

/** Клавиша Z (без модификаторов) — засчитать / отменить. Нажатия до появления обратной связи не считаются. */
export function useZKey(enabled: boolean, handler: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since || e.code !== 'KeyZ' || e.ctrlKey || e.metaKey || e.altKey) return;
      // в поле ввода Z — это буква
      if (e.target instanceof HTMLInputElement && !e.target.disabled) return;
      if (e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      handler();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, handler]);
}

const words = (a: Attempt) => [a, ...(a.parts ?? [])];

/**
 * Опечатка в ответе: 'pending' — похоже на опечатку, ещё не засчитана; 'accepted' — засчитана кнопкой.
 * Попытка пишется неверной сразу, и только «Засчитать опечатку» правит её — как в чанках.
 */
export function typoState(a: Attempt): 'pending' | 'accepted' | null {
  if (words(a).some((w) => w.tags.includes(TYPO_ACCEPTED))) return 'accepted';
  return canAcceptTypo(a) ? 'pending' : null;
}

/** Кнопка «Засчитать опечатку» / «Отменить» (клавиша Z) — для заголовка карточки обратной связи. */
export function TypoButton({
  attempt,
  onAccept,
  onUndo,
  readOnly = false,
}: {
  attempt: Attempt;
  onAccept: () => void;
  onUndo: () => void;
  readOnly?: boolean;
}) {
  const state = readOnly ? null : typoState(attempt);
  useZKey(state !== null, state === 'accepted' ? onUndo : onAccept);
  if (state === 'pending')
    return (
      <button
        onClick={onAccept}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:border-emerald-500 hover:text-emerald-800"
        title={t({
          ru: 'Одна буква не там, где окончание, — засчитать как верный ответ',
          pl: 'Jedna litera poza końcówką — zalicz jako poprawną odpowiedź',
        })}
      >
        {t({ ru: 'Засчитать опечатку', pl: 'Zalicz literówkę' })} <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
      </button>
    );
  if (state === 'accepted')
    return (
      <button onClick={onUndo} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:border-slate-500">
        {t({ ru: 'Отменить', pl: 'Cofnij' })} <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
      </button>
    );
  return null;
}

/** Подсветка различий «Ты написал / Правильно» для слов с опечаткой (засчитанной или нет). */
export function TypoDiff({ attempt }: { attempt: Attempt }) {
  const list = words(attempt).filter((w) => w.typo || w.tags.includes(TYPO_ACCEPTED));
  if (!list.length) return null;
  return (
    <div className="space-y-2">
      {list.map((w, i) => (
        <DiffText key={i} given={w.given.trim().toLowerCase()} expected={w.expected.toLowerCase()} />
      ))}
    </div>
  );
}

/** Заголовок и цвет карточки при опечатке — как в чанках. */
export const TYPO_TITLE = {
  pending: () => t({ ru: 'Похоже на опечатку', pl: 'Wygląda na literówkę' }),
  accepted: () => t({ ru: '✓ Опечатка засчитана', pl: '✓ Literówka zaliczona' }),
};
export const TYPO_TONE = {
  pending: 'border-beak-300 bg-beak-300/30',
  accepted: 'border-emerald-300 bg-emerald-50',
};
