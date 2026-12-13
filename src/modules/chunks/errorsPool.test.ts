import { describe, expect, it } from 'vitest';
import { wordSets } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import { buildChunkExercises, countAvailable, DEFAULT_CHUNK_SETTINGS } from './exercises';
import { chunkWords } from './hardWords';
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
  att(fixed, false, NOW - 2000),
  att(fixed, true, NOW - 1000),
  att(old, false, NOW - DAY),
  att(old, true, NOW - DAY + 1000),
  att(open, false, NOW - DAY),
];
const states = chunkStates(data, NOW);
const s = { ...DEFAULT_CHUNK_SETTINGS, pool: 'errors' as const, count: 10, topics: [], types: [], levels: [] };

describe('группа «Ошибки» у чанков', () => {
  it('ошибки сегодня, даже исправленные, и неисправленные; сначала неисправленные', () => {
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

describe('«Трудные фразы»', () => {
  const at = (id: string, correct: boolean, daysAgo: number, tags: string[] = []) => ({
    ...att(id, correct, NOW - daysAgo * DAY + seq),
    tags,
  });
  const hs = { ...s, pool: 'hard' as const };

  it('фраза с ошибкой — в группе; ответ с подсказкой день не засчитывает', () => {
    const a = chunks[5].id;
    const list = [at(a, false, 3), at(a, true, 3, ['hinted']), at(a, true, 2, ['hinted']), at(a, true, 1, ['hinted'])];
    const words = wordSets(chunkWords(list, NOW));
    expect(words.hard.get(a)?.cleanDays).toBe(0);
    expect(countAvailable(chunks, hs, new Map(), new Set(), NOW, words)).toBe(1);
    const exs = buildChunkExercises(chunks, hs, Math.random, new Map(), new Map(), new Set(), { now: NOW, words });
    expect(exs.map((e) => e.chunk.id)).toEqual([a]);
  });

  it('«Умная»: недавно трудная фраза идёт сразу после ошибок', () => {
    const ids = chunks.slice(10, 40).map((c) => c.id);
    // всё решено вчера (на повторении), одна фраза недавно вышла из трудных
    const solved = ids.map((id) => at(id, true, 1));
    const r = ids[29];
    const exit = [at(r, false, 6), at(r, true, 6), at(r, true, 5), at(r, true, 4)];
    const list = [...exit, ...solved];
    const words = wordSets(chunkWords(list, NOW));
    expect(words.recovered.has(r)).toBe(true);
    const st = chunkStates(list, NOW);
    const sm = { ...s, pool: 'smart' as const, count: 3, auto: true };
    const scoped = chunks.filter((c) => ids.includes(c.id));
    for (let i = 0; i < 5; i++) {
      const exs = buildChunkExercises(scoped, sm, Math.random, st, new Map(), new Set(), {
        now: NOW,
        words,
        smart: { newQuota: 0, newLeft: 0 },
      });
      expect(exs.map((e) => e.chunk.id)).toContain(r);
    }
  });
});
