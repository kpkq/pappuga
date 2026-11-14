import type { Attempt } from '../../core/types';
import type { CasesExercise } from './exercises';

/**
 * Незаконченный подход хранится в localStorage, чтобы его можно было продолжить
 * после перехода в справочник или перезагрузки страницы. Ключ — от рабочего названия PLapp.
 */
const KEY = 'plapp.cases.activeSession';

export interface ActiveSession {
  exercises: CasesExercise[];
  attempts: Attempt[];
  /** Размер фазы для режима «Две фазы» (первые phaseSize заданий — фаза 1) */
  phaseSize?: number;
  startedAt: number;
}

export function loadActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ActiveSession;
    if (!Array.isArray(s.exercises) || !Array.isArray(s.attempts)) return null;
    if (s.attempts.length >= s.exercises.length) return null; // уже закончен
    return s;
  } catch {
    return null;
  }
}

export function saveActiveSession(s: ActiveSession) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* хранилище недоступно — продолжить не получится, но тренировка работает */
  }
}

export function clearActiveSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* не критично */
  }
}
