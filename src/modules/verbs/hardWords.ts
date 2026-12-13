// «Трудные слова» глаголов (SPEC §8, §16): правило общее — src/core/hardWords.ts; слово — инфинитив.
import { tagValues } from '../../core/stats/aggregate';
import { wordProgress, type WordProgress } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { MODULE } from './exercises';

const lemmaOf = (a: Attempt) => (a.module === MODULE ? tagValues(a.tags, 'lemma')[0] : undefined);

export const verbWords = (attempts: Attempt[], now: number = Date.now()): WordProgress =>
  wordProgress(attempts, lemmaOf, now);
