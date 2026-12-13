// «Трудные слова» падежей (SPEC §8): правило общее — src/core/hardWords.ts; слово — лемма.
import { tagValues } from '../../core/stats/aggregate';
import { wordProgress, type WordProgress } from '../../core/hardWords';
import type { Attempt } from '../../core/types';

/** Лемма ответа по падежам; у пары «прил. + сущ.» каждое слово — своя попытка со своей леммой. */
const lemmaOf = (a: Attempt) => (a.module === 'cases' ? tagValues(a.tags, 'lemma')[0] : undefined);

export const caseWords = (attempts: Attempt[], now: number = Date.now()): WordProgress =>
  wordProgress(attempts, lemmaOf, now);
