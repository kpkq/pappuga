import { useCallback, useEffect, useRef, useState } from 'react';
import { attemptStore } from '../attempts/store';
import { newId } from '../id';
import type { Attempt } from '../types';

type Draft = Omit<Attempt, 'id' | 'ts' | 'ms' | 'parts' | 'partOf'>;
/**
 * То, что модуль знает об ответе. id, время и длительность проставляет ядро.
 * parts — составной ответ (несколько слов в одном задании): каждая часть — своя попытка.
 */
export type AttemptDraft = Draft & { parts?: Draft[] };

/**
 * Движок подхода: текущее задание, приём ответа, запись попытки, переход дальше.
 * Ничего не знает о содержимом заданий.
 */
export function useSession<E>(items: E[], initialAttempts: Attempt[] = []) {
  // продолжение сохранённого подхода: уже отвеченные задания пропускаем
  const [index, setIndex] = useState(initialAttempts.length);
  const [attempts, setAttempts] = useState<Attempt[]>(initialAttempts);
  const [current, setCurrent] = useState<Attempt | null>(null);
  const currentRef = useRef<Attempt | null>(null);
  const shownAt = useRef(performance.now());
  const answered = useRef(false);

  useEffect(() => {
    shownAt.current = performance.now();
  }, [index]);

  const answer = useCallback((draft: AttemptDraft) => {
    if (answered.current) return;
    const { parts: partDrafts, ...main } = draft;
    const ts = Date.now();
    const ms = Math.round(performance.now() - shownAt.current);
    const id = newId();
    const parts: Attempt[] = (partDrafts ?? []).map((p) => ({ ...p, id: newId(), ts, ms, partOf: id }));
    const attempt: Attempt = { ...main, id, ts, ms, ...(parts.length ? { parts } : {}) };
    // помечаем ответ только когда попытка собрана — если что-то упадёт выше, можно нажать ещё раз
    answered.current = true;
    currentRef.current = attempt;
    setCurrent(attempt);
    setAttempts((prev) => [...prev, attempt]);
    // в хранилище каждая часть — отдельная запись (статистика по каждому слову)
    const stored: Attempt[] = [{ ...main, id, ts, ms }, ...parts];
    for (const a of stored)
      attemptStore.add(a).catch((err) => console.error('Не удалось сохранить попытку', err));
  }, []);

  const next = useCallback(() => {
    if (!answered.current) return;
    answered.current = false;
    currentRef.current = null;
    setCurrent(null);
    setIndex((i) => i + 1);
  }, []);

  /** Изменить текущую попытку (до «Дальше») — та же запись, новая не создаётся. */
  const amend = useCallback((change: (a: Attempt) => Attempt) => {
    const cur = currentRef.current;
    if (!cur) return;
    const updated = { ...change(cur), id: cur.id };
    currentRef.current = updated;
    setCurrent(updated);
    setAttempts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    // в хранилище части составного ответа — отдельные записи, как при answer
    const { parts, ...main } = updated;
    for (const a of [main, ...(parts ?? [])])
      attemptStore.put(a).catch((err) => console.error('Не удалось обновить попытку', err));
  }, []);

  return {
    index,
    total: items.length,
    item: items[index] as E | undefined,
    current,
    attempts,
    answer,
    amend,
    next,
    finished: index >= items.length,
  };
}
