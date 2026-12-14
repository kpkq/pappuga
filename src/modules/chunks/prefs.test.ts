import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import { buildChunkExercises, DEFAULT_CHUNK_SETTINGS, gradeTyped, makeExercise, type BuildOptions, type ProduceExercise } from './exercises';
import { chunkStates, nextStage } from './progress';

const T0 = new Date(2026, 10, 1, 12).getTime();
let seq = 0;
const att = (itemId: string, mode: string, correct: boolean, ts: number): Attempt => ({
  id: `p${seq++}`,
  ts,
  module: 'chunks',
  mode,
  itemId,
  correct,
  expected: '',
  given: '',
  tags: [],
  ms: 1000,
});
const rng = () => {
  let x = 42;
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
};

describe('настройки чанков (этап 13)', () => {
  it('ошибка не опускает ступень, если выключено', () => {
    expect(nextStage({ mode: 'produce', correct: false })).toBe('cloze');
    expect(nextStage({ mode: 'produce', correct: false }, false)).toBe('produce');
  });

  it('без карточки знакомства — новые чанки без intro', () => {
    const s = { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 3 };
    expect(buildChunkExercises(chunks, s, rng()).every((e) => e.intro)).toBe(true);
    const off = buildChunkExercises(chunks, s, rng(), new Map(), new Map(), new Set(), { autoIntro: false });
    expect(off.some((e) => e.intro)).toBe(false);
  });

  it('квота и лимит новых в день', () => {
    const errs = chunks.filter((c) => c.topic === 'formalities').slice(0, 10);
    const states = chunkStates(errs.map((c) => att(c.id, 'cloze', false, T0)), T0);
    const errIds = new Set(errs.map((c) => c.id));
    const s = { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 10 };
    const newOf = (opts: BuildOptions) =>
      buildChunkExercises(chunks, s, rng(), states, new Map(), new Set(), opts).filter((e) => !errIds.has(e.chunk.id))
        .length;
    expect(newOf({ smart: { newQuota: 2, newLeft: Infinity } })).toBe(2);
    expect(newOf({ smart: { newQuota: 5, newLeft: 1 } })).toBe(1);
    expect(newOf({ smart: { newQuota: 5, newLeft: 0 } })).toBe(0);
  });

  it('нестрогая диакритика: засчитано, diacriticOnly, без error-kind', () => {
    const chunk = chunks.find((c) => c.id === 'formalities-004')!; // wypełnić wniosek drukowanymi literami
    const ex = makeExercise(chunk, 'produce', rng()) as ProduceExercise;
    const plain = chunk.pl.replace('ł', 'l').replace('ć', 'c');
    expect(gradeTyped(ex, plain).correct).toBe(false);
    const d = gradeTyped(ex, plain, false, true);
    expect(d).toMatchObject({ correct: true, diacriticOnly: true });
    expect(d.tags.some((t) => t.startsWith('error-kind'))).toBe(false);
  });

  it('свои интервалы и порог', () => {
    const DAY = 86_400_000;
    // второй шаг — в срок, через 4 дня
    const list = [att('c1', 'cloze', true, T0), att('c1', 'cloze', true, T0 + 4 * DAY)];
    const st = chunkStates(list, T0 + 4 * DAY, { intervals: [4, 9], knownAfterDays: 2 }).get('input|c1')!;
    expect(st.status).toBe('known');
    expect(st.nextDue).toBe(new Date(2026, 10, 14).getTime());
  });
});
