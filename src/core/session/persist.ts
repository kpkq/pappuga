import type { Attempt } from '../types';

/** Незаконченный подход любого модуля: задания + уже данные ответы. */
export interface SavedSession<E> {
  exercises: E[];
  attempts: Attempt[];
  startedAt: number;
}

/** Хранилище незаконченного подхода в localStorage под ключом модуля. */
export function sessionStore<E>(key: string) {
  return {
    load(): SavedSession<E> | null {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const s = JSON.parse(raw) as SavedSession<E>;
        if (!Array.isArray(s.exercises) || !Array.isArray(s.attempts)) return null;
        if (s.attempts.length >= s.exercises.length) return null; // уже закончен
        return s;
      } catch {
        return null;
      }
    },
    save(s: SavedSession<E>) {
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {
        /* хранилище недоступно — продолжить не получится, но тренировка работает */
      }
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {
        /* не критично */
      }
    },
  };
}
