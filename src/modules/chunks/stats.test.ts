import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { levelThresholds } from '../../core/stats/levels';
import { chunkStates } from './progress';
import {
  errorKindCounts,
  memoryHistory,
  memoryLevel,
  memoryLevels,
  myVariants,
  problemChunks,
  selfAcceptedShare,
} from './stats';

let seq = 0;
const att = (itemId: string, correct: boolean, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts: 1000 + seq,
  module: 'chunks',
  mode: 'produce',
  itemId,
  correct,
  expected: 'płacę kartą',
  given: 'x',
  tags: [],
  ms: 1000,
  ...extra,
});

describe('problemChunks', () => {
  const data = [
    // a: 3 ответа, 2 ошибки
    att('a', false, { given: 'old' }),
    att('a', true),
    att('a', false, { given: 'newest' }),
    // b: 4 ответа, 2 ошибки — та же сумма ошибок, но точность лучше
    att('b', false),
    att('b', false),
    att('b', true),
    att('b', true),
    // c: мало ответов
    att('c', false),
    att('c', false),
    // d: без ошибок
    att('d', true),
    att('d', true),
    att('d', true),
    // чужой модуль
    att('a', false, { module: 'cases' }),
  ];
  it('sorts by errors, then worse accuracy; needs min attempts and an error', () => {
    expect(problemChunks(data).map((p) => p.chunkId)).toEqual(['a', 'b']);
  });
  it('remembers the latest wrong answer', () => {
    expect(problemChunks(data)[0]).toMatchObject({ total: 3, errors: 2, lastWrong: 'newest' });
  });
  it('skips chunks marked as known', () => {
    expect(problemChunks(data, { known: new Set(['a']) }).map((p) => p.chunkId)).toEqual(['b']);
  });
});

describe('errorKindCounts', () => {
  it('counts error-kind tags, most frequent first', () => {
    const data = [
      att('a', false, { tags: ['error-kind:ending'] }),
      att('b', false, { tags: ['error-kind:typo'] }),
      att('c', true, { tags: ['error-kind:typo', 'self-accepted'] }),
    ];
    expect(errorKindCounts(data)).toEqual([
      { kind: 'typo', count: 2 },
      { kind: 'ending', count: 1 },
    ]);
  });
});

describe('myVariants', () => {
  it('lists self-accepted answers, merging the same answer typed differently', () => {
    const data = [
      att('a', true, { given: 'Płace kartą', tags: ['self-accepted'], ts: 1 }),
      att('a', true, { given: 'płace kartą!', tags: ['self-accepted'], ts: 5 }),
      att('b', true, { given: 'other', tags: ['self-accepted'], ts: 3 }),
      att('c', false, { given: 'not accepted' }),
    ];
    const v = myVariants(data);
    expect(v.map((x) => [x.chunkId, x.count])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
    expect(v[0].given).toBe('płace kartą!');
  });
  it('share of self-accepted answers', () => {
    expect(selfAcceptedShare([att('a', true, { tags: ['self-accepted'] }), att('b', true)])).toEqual({ count: 1, share: 0.5 });
  });
});

describe('memory levels', () => {
  const DAY = 86_400_000;
  const T0 = new Date(2026, 10, 1, 12).getTime();
  const srs = { intervals: [1, 2, 3, 5, 7], knownAfterDays: 3 };
  const th = levelThresholds(srs);
  const at = (itemId: string, correct: boolean, day: number, extra: Partial<Attempt> = {}) =>
    att(itemId, correct, { ts: T0 + day * DAY, ...extra });
  // id → n верных ответов, каждый в срок (через 1, 2, 3, 5, 7, 7… дней): серия n шагов
  const onTimeDays = (n: number) => {
    const out = [0];
    for (let k = 1; k < n; k++) out.push(out[k - 1] + srs.intervals[Math.min(k, srs.intervals.length) - 1]);
    return out;
  };
  const streak = (id: string, n: number) => onTimeDays(n).map((d) => at(id, true, d));

  it('пороги из настроек', () => {
    expect(th).toEqual({ known: 3, solid: 5, forever: 8, maxInterval: 7 });
    expect(levelThresholds({ intervals: [7], knownAfterDays: 2 })).toMatchObject({ solid: 3, forever: 6 });
    // падежи: максимальный интервал 30 дней — «навсегда» после одного такого
    expect(levelThresholds({ intervals: [1, 3, 7, 14, 30], knownAfterDays: 3 })).toMatchObject({ solid: 5, forever: 6 });
  });

  it('уровень по серии верных дней', () => {
    const data = [
      at('err', true, 0),
      at('err', false, 1),
      ...streak('l1', 1),
      at('hint', true, 0, { tags: ['hinted'] }),
      ...streak('al', 2),
      ...streak('kn', 4),
      ...streak('so', 6),
      ...streak('fo', 8),
    ];
    const states = chunkStates(data, T0 + 40 * DAY, srs);
    const lv = (id: string, known?: Set<string>) => memoryLevel(id, states, th, known);
    expect(lv('none')).toBe('new');
    expect(lv('none', new Set(['none']))).toBe('forever');
    expect(lv('err')).toBe('learning'); // последний ответ неверный — серия обнулилась
    expect(lv('l1')).toBe('learning');
    expect(lv('hint')).toBe('learning');
    expect(lv('al')).toBe('almost');
    expect(lv('kn')).toBe('known');
    expect(lv('so')).toBe('solid');
    expect(lv('fo')).toBe('forever');
  });

  it('незакрытые варианты держат на «почти выучено»', () => {
    const chunk = { id: 'v', variants: [{ pl: 'x', ru: 'y' }] };
    const states = chunkStates(streak('v', 6), T0 + 40 * DAY, srs, [chunk]);
    expect(memoryLevel('v', states, th)).toBe('almost');
  });

  it('memoryLevels группирует и сортирует по сроку', () => {
    const data = [...streak('a', 1), at('b', true, 5)];
    const states = chunkStates(data, T0 + 40 * DAY, srs);
    const out = memoryLevels(['a', 'b', 'c'], states, th);
    expect(out.learning).toEqual(['a', 'b']);
    expect(out.new).toEqual(['c']);
  });

  it('динамика: уровни на конец каждого дня', () => {
    // a — в срок в дни 0, 1, 3; b — верно в день 1, ошибка в день 3
    const data = [...streak('a', 3), at('b', true, 1), at('b', false, 3)];
    const chunkList = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const hist = memoryHistory(data, chunkList, srs, T0 + 3 * DAY);
    expect(hist).toHaveLength(7); // ответы только 4 дня — но не меньше недели
    const last4 = hist.slice(-4).map((d) => d.counts);
    expect(last4[0]).toMatchObject({ new: 2, learning: 1 });
    expect(last4[1]).toMatchObject({ new: 1, almost: 1, learning: 1 });
    expect(last4[2]).toMatchObject({ new: 1, almost: 1, learning: 1, error: 0 });
    // b ошибся в 3-й день: уровень «изучается», ошибка — в счётчике дня
    expect(last4[3]).toMatchObject({ new: 1, known: 1, learning: 1, error: 1 });
    expect(hist[0].counts.new).toBe(3);
    // дни идут подряд, последний — сегодня
    expect(new Date(hist[6].day).getDate()).toBe(new Date(T0 + 3 * DAY).getDate());
    expect(new Date(hist[5].day).getDate()).toBe(new Date(T0 + 2 * DAY).getDate());
  });

  it('динамика не длиннее 30 дней', () => {
    const hist = memoryHistory([at('a', true, 0)], [{ id: 'a' }], srs, T0 + 100 * DAY);
    expect(hist).toHaveLength(30);
    expect(hist.every((d) => d.counts.learning === 1)).toBe(true);
  });
});
