// «Трудные фразы» чанков (SPEC §8, §12): правило общее — src/core/hardWords.ts; слово — фраза (id чанка).
import { wordProgress, type WordProgress } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { attemptKey } from './progress';

/** Ответ с подсказкой-лампочкой не засчитывается — как и в интервалах повторения. */
const keyOf = (a: Attempt) => (attemptKey(a) && !(a.correct && a.tags.includes('hinted')) ? a.itemId : undefined);

export const chunkWords = (attempts: Attempt[], now: number = Date.now()): WordProgress =>
  wordProgress(attempts, keyOf, now);
