import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import { buildChunkExercises, countAvailable, DEFAULT_CHUNK_SETTINGS } from './exercises';
import { chunkStates, progressCounts } from './progress';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
const att = (itemId: string, correct: boolean, ts: number): Attempt => ({
  id: `c${seq++}`,
  ts,
  module: 'chunks',
  mode: 'produce',
  itemId,
  correct,
  expected: 'x',
  given: 'x',
  tags: [],
  ms: 1000,
});

const [fixed, old, open] = chunks.slice(0, 3).map((c) => c.id);
const data = [
  att(fixed, false, NOW - 2 * DAY),
  att(fixed, true, NOW - 2 * DAY + 1000),
  att(old, false, NOW - 10 * DAY),
  att(old, true, NOW - 10 * DAY + 1000),
  att(open, false, NOW - DAY),
];
const states = chunkStates(data, NOW);
const s = { ...DEFAULT_CHUNK_SETTINGS, pool: 'errors' as const, count: 10, topics: [], types: [], levels: [] };

describe('группа «Ошибки» у чанков', () => {
  it('недавние ошибки, даже исправленные; сначала неисправленные', () => {
    expect(countAvailable(chunks, s, states, new Set(), NOW)).toBe(2);
    const exs = buildChunkExercises(chunks, s, Math.random, states, new Map(), new Set(), { now: NOW });
    expect(exs.map((e) => e.chunk.id).sort()).toEqual([fixed, open].sort());
  });

  it('полоска прогресса', () => {
    const c = progressCounts([fixed, old, open], states, new Set(), NOW);
    expect(c).toMatchObject({ errors: 2, learning: 1, new: 0 });
    // «Уже знаю» — не ошибка
    expect(progressCounts([fixed], states, new Set([fixed]), NOW)).toMatchObject({ errors: 0, known: 1 });
  });
});

describe('«+N сегодня» у ошибок', () => {
  it('считает задания с ошибкой сегодня', () => {
    const today = [att('t1', false, NOW - 1000), att('t1', true, NOW - 500)];
    const st = chunkStates([...data, ...today], NOW);
    expect(progressCounts([fixed, open, 't1'], st, new Set(), NOW)).toMatchObject({ errors: 3, errorsToday: 1 });
  });
});
