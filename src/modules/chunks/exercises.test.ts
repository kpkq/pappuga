import { describe, expect, it } from 'vitest';
import { computeStates } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import {
  buildChunkExercises,
  DEFAULT_CHUNK_SETTINGS,
  firstLetters,
  gradeRecognize,
  gradeTyped,
  makeExercise,
  selfAccept,
  undoSelfAccept,
  type ClozeExercise,
  type RecognizeExercise,
} from './exercises';
import { attemptKey, chunkState, lastAttempts, nextStage, progressCounts } from './progress';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 1, 12).getTime();

let seq = 0;
const att = (itemId: string, mode: string, correct: boolean, ts: number, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts,
  module: 'chunks',
  mode,
  itemId,
  correct,
  expected: '',
  given: '',
  tags: [],
  ms: 1000,
  ...extra,
});

// детерминированный «случайный» генератор
const rng = () => {
  let x = 42;
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
};

const chunk = chunks.find((c) => c.id === 'shop-002')!; // płacę kartą

describe('nextStage', () => {
  it('starts at recognize and climbs on correct answers', () => {
    expect(nextStage()).toBe('recognize');
    expect(nextStage({ mode: 'recognize', correct: true })).toBe('cloze');
    expect(nextStage({ mode: 'cloze', correct: true })).toBe('produce');
    expect(nextStage({ mode: 'produce', correct: true })).toBe('produce');
  });
  it('steps down one on a mistake, not below the first', () => {
    expect(nextStage({ mode: 'produce', correct: false })).toBe('cloze');
    expect(nextStage({ mode: 'recognize', correct: false })).toBe('recognize');
  });
});

describe('chunk status', () => {
  it('ignores attempts of other modules', () => {
    expect(attemptKey(att('x', 'choose-form', true, T0, { module: 'cases' }))).toBeNull();
  });
  it('new → learning → error, known after 3 days of correct input', () => {
    const now = T0 + 10 * DAY;
    expect(chunkState('c1', computeStates([], attemptKey, now)).status).toBe('new');

    const learning = [att('c1', 'recognize', true, T0)];
    expect(chunkState('c1', computeStates(learning, attemptKey, now)).status).toBe('learning');

    const error = [...learning, att('c1', 'cloze', false, T0 + DAY)];
    expect(chunkState('c1', computeStates(error, attemptKey, now))).toMatchObject({ status: 'error', due: true });

    const known = [0, 1, 2].map((d) => att('c1', 'produce', true, T0 + d * DAY));
    expect(chunkState('c1', computeStates(known, attemptKey, T0 + 3 * DAY)).status).toBe('known');
  });
  it('counts progress for a topic', () => {
    const states = computeStates([att('a', 'recognize', true, T0), att('b', 'recognize', false, T0)], attemptKey, T0);
    expect(progressCounts(['a', 'b', 'c'], states)).toMatchObject({ total: 3, new: 1, learning: 1, errors: 1 });
  });
});

describe('buildChunkExercises', () => {
  it('filters by topic and respects count, one exercise per chunk', () => {
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, topics: ['cafe'], count: 5 }, rng());
    expect(exs).toHaveLength(5);
    expect(exs.every((e) => e.chunk.topic === 'cafe')).toBe(true);
    expect(new Set(exs.map((e) => e.chunk.id)).size).toBe(5);
  });
  it('auto stage follows the last answer; new chunks get an intro card', () => {
    const last = lastAttempts([att('shop-002', 'recognize', true, T0)]);
    const states = computeStates([att('shop-002', 'recognize', true, T0)], attemptKey, T0);
    const exs = buildChunkExercises(
      chunks,
      { ...DEFAULT_CHUNK_SETTINGS, topics: ['shop'], count: 100, pool: 'all' },
      rng(),
      states,
      last,
    );
    const known = exs.find((e) => e.chunk.id === 'shop-002')!;
    expect(known).toMatchObject({ mode: 'cloze', intro: false });
    expect(exs.filter((e) => e.chunk.id !== 'shop-002').every((e) => e.mode === 'recognize' && e.intro)).toBe(true);
  });
  it('manual stages are used when auto is off', () => {
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, auto: false, stages: ['produce'], count: 100 }, rng());
    expect(exs.every((e) => e.mode === 'produce')).toBe(true);
  });
  it('the «errors» group picks only chunks whose last answer was wrong', () => {
    const states = computeStates([att('work-001', 'cloze', false, T0)], attemptKey, T0);
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, pool: 'errors', count: 10 }, rng(), states);
    expect(exs.map((e) => e.chunk.id)).toEqual(['work-001']);
  });
});

describe('grading', () => {
  it('recognize: wrong option records its error kind', () => {
    const ex = makeExercise(chunk, 'recognize', rng()) as RecognizeExercise;
    expect(ex.options).toHaveLength(4);
    const wrong = ex.options.find((o) => o.kind === 'case')!;
    const d = gradeRecognize(ex, wrong);
    expect(d).toMatchObject({ correct: false, givenCategory: 'case', expected: 'płacę kartą' });
    expect(d.tags).toEqual(expect.arrayContaining(['module:chunks', 'mode:recognize', 'topic:shop', 'skill:choice', 'rel-rule:tool_instr', 'error-kind:case']));
  });
  it('cloze: checks against the example answer and its accepted variants', () => {
    const ex: ClozeExercise = { ...(makeExercise(chunk, 'cloze', rng()) as ClozeExercise), example: chunk.examples[1] };
    expect(gradeTyped(ex, 'Płaciłem kartą').correct).toBe(true);
    const wrong = gradeTyped(ex, 'płaciłam kartę');
    expect(wrong).toMatchObject({ correct: false, givenCategory: 'ending' });
    expect(wrong.tags).toContain('error-kind:ending');
  });
  it('self-accept flips the same attempt to correct and keeps what was typed', () => {
    const a = att('shop-002', 'produce', false, T0, { given: 'płace kartą', tags: ['error-kind:diacritic'] });
    const ok = selfAccept(a);
    expect(ok).toMatchObject({ id: a.id, correct: true, given: 'płace kartą' });
    expect(ok.tags).toEqual(['error-kind:diacritic', 'self-accepted']);
    expect(undoSelfAccept(ok)).toMatchObject({ correct: false, tags: ['error-kind:diacritic'] });
  });
  it('first letters hint', () => expect(firstLetters('Chodzi o to, że')).toBe('C… o… t… ż…'));
});
