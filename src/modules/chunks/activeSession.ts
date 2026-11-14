import { sessionStore } from '../../core/session/persist';
import type { ChunkExercise } from './exercises';

/** Незаконченный подход по чанкам (ключ в стиле plapp.* — как у падежей). */
export const chunkSession = sessionStore<ChunkExercise>('plapp.chunks.activeSession');
