import { useCallback, useState } from 'react';

/**
 * «Уже знаю» (SPEC §12.3a): чанки, отмеченные вручную, не попадают в тренировки.
 * Это настройка, а не ответ — хранится отдельно от попыток, Attempt не создаёт.
 */
const KEY = 'plapp.chunks.known';

export function loadKnown(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveKnown(ids: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    /* хранилище недоступно — отметка проживёт до перезагрузки */
  }
}

export function useKnownMarks() {
  const [known, setKnown] = useState<Set<string>>(loadKnown);

  const update = useCallback((change: (s: Set<string>) => void) => {
    // читаем свежее значение: отметку могли поставить на другой странице
    const next = loadKnown();
    change(next);
    saveKnown(next);
    setKnown(next);
  }, []);

  const mark = useCallback((id: string) => update((s) => s.add(id)), [update]);
  const unmark = useCallback((id: string) => update((s) => s.delete(id)), [update]);
  const unmarkAll = useCallback(() => update((s) => s.clear()), [update]);

  return { known, mark, unmark, unmarkAll };
}
