import { useCallback, useEffect, useRef, useState } from 'react';
import { attemptStore } from '../attempts/store';
import { newId } from '../id';
import type { Attempt } from '../types';

/** То, что модуль знает об ответе. id, время и длительность проставляет ядро. */
export type AttemptDraft = Omit<Attempt, 'id' | 'ts' | 'ms'>;

/**
 * Движок подхода: текущее задание, приём ответа, запись попытки, переход дальше.
 * Ничего не знает о содержимом заданий.
 */
export function useSession<E>(items: E[], initialAttempts: Attempt[] = []) {
  // продолжение сохранённого подхода: уже отвеченные задания пропускаем
  const [index, setIndex] = useState(initialAttempts.length);
  const [attempts, setAttempts] = useState<Attempt[]>(initialAttempts);
  const [current, setCurrent] = useState<Attempt | null>(null);
  const shownAt = useRef(performance.now());
  const answered = useRef(false);

  useEffect(() => {
    shownAt.current = performance.now();
  }, [index]);

  const answer = useCallback((draft: AttemptDraft) => {
    if (answered.current) return;
    const attempt: Attempt = {
      ...draft,
      id: newId(),
      ts: Date.now(),
      ms: Math.round(performance.now() - shownAt.current),
    };
    // помечаем ответ только когда попытка собрана — если что-то упадёт выше, можно нажать ещё раз
    answered.current = true;
    setCurrent(attempt);
    setAttempts((prev) => [...prev, attempt]);
    attemptStore.add(attempt).catch((err) => console.error('Не удалось сохранить попытку', err));
  }, []);

  const next = useCallback(() => {
    if (!answered.current) return;
    answered.current = false;
    setCurrent(null);
    setIndex((i) => i + 1);
  }, []);

  return {
    index,
    total: items.length,
    item: items[index] as E | undefined,
    current,
    attempts,
    answer,
    next,
    finished: index >= items.length,
  };
}
