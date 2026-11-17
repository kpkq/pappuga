// Ступень «Знакомство» — сопоставление польских фраз с переводом (SPEC §12.3).
import { shuffle, type Rng } from '../../core/random';
import type { Chunk } from './types';

export const MAX_ROUND = 5;

/** Делит фразы на раунды до MAX_ROUND пар, примерно поровну (7 → 4 + 3, а не 6 + 1). */
export function splitRounds<T>(items: readonly T[], max = MAX_ROUND): T[][] {
  if (!items.length) return [];
  const rounds = Math.ceil(items.length / max);
  const out: T[][] = [];
  let from = 0;
  for (let r = 0; r < rounds; r++) {
    const size = Math.ceil((items.length - from) / (rounds - r));
    out.push(items.slice(from, from + size));
    from += size;
  }
  return out;
}

export interface MatchRound {
  left: Chunk[];
  right: Chunk[];
}

/** Раунды: оба столбца перемешаны независимо. */
export const makeRounds = (chunks: readonly Chunk[], rng: Rng = Math.random): MatchRound[] =>
  splitRounds(shuffle(chunks, rng)).map((r) => ({ left: shuffle(r, rng), right: shuffle(r, rng) }));

/** Пара верна, если перевод тот же (у двух фраз может совпасть перевод — подходит любой). */
export const isPair = (pl: Chunk, ru: Chunk) => pl.id === ru.id || pl.ru.trim() === ru.ru.trim();
