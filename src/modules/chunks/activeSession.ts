import { sessionStore } from '../../core/session/persist';
import type { ChunkExercise } from './exercises';
import { LADDER } from './progress';

const store = sessionStore<ChunkExercise>('plapp.chunks.activeSession');

/**
 * Незаконченный подход по чанкам (ключ в стиле plapp.* — как у падежей).
 * Подход со старой ступенью (например, убранное «Узнавание») продолжить нельзя — он сбрасывается.
 */
export const chunkSession = {
  ...store,
  load() {
    const s = store.load();
    if (s && s.exercises.some((e) => !LADDER.includes(e.mode))) {
      store.clear();
      return null;
    }
    return s;
  },
};
