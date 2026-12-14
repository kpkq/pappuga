import { describe, expect, it } from 'vitest';
import { shuffle } from './random';
import {
  HARD_EXIT_DAYS,
  hardMap,
  hardOrder,
  hardWordCount,
  RECOVERED_DAYS,
  recoveredPicks,
  taskPriority,
  wordProgress,
  type HardMap,
} from './hardWords';
import type { Attempt } from './types';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
/** Ответ на слово `key` daysAgo дней назад (дробные — часы). */
const att = (key: string, correct: boolean, daysAgo: number): Attempt => ({
  id: `h${seq++}`,
  ts: NOW - daysAgo * DAY + seq,
  module: 'cases',
  mode: 'choose-form',
  itemId: key,
  correct,
  expected: 'x',
  given: 'x',
  tags: [],
  ms: 1000,
});
const prog = (list: Attempt[]) => wordProgress(list, (a) => a.itemId, NOW);

describe('wordProgress: когда слово трудное', () => {
  it('ошибка — трудное; верно в 3 разных дня после неё — вышло', () => {
    const p = prog([att('a', false, 5), att('a', true, 5), att('a', true, 4), att('a', true, 3)]);
    expect(p.hard).toEqual([]);
    expect(p.recovered.has('a')).toBe(true);
  });

  it('много верных ответов в один день — это один день', () => {
    const p = prog([att('a', false, 0.3), ...Array.from({ length: 10 }, () => att('a', true, 0.2))]);
    expect(p.hard).toHaveLength(1);
    expect(p.hard[0]).toMatchObject({ key: 'a', cleanDays: 1, doneToday: true });
  });

  it('новая ошибка начинает отсчёт заново', () => {
    const p = prog([att('a', false, 6), att('a', true, 5), att('a', true, 4), att('a', false, 3), att('a', true, 2)]);
    expect(p.hard[0]).toMatchObject({ key: 'a', cleanDays: 1, doneToday: false });
  });

  it(`недавно трудное — ${RECOVERED_DAYS} дней после выхода`, () => {
    const exit = (daysAgo: number) => [
      att('x', false, daysAgo + 2),
      att('x', true, daysAgo + 2),
      att('x', true, daysAgo + 1),
      att('x', true, daysAgo),
    ];
    expect(prog(exit(RECOVERED_DAYS - 1)).recovered.has('x')).toBe(true);
    expect(prog(exit(RECOVERED_DAYS + 1)).recovered.has('x')).toBe(false);
  });

  it('без ошибок — не трудное и не недавно трудное', () => {
    const p = prog([att('a', true, 1)]);
    expect(p.hard).toEqual([]);
    expect(p.recovered.size).toBe(0);
  });

  it('порядок: сегодня не засчитанные → больше ошибок в последних 5 → меньше дней → свежая ошибка', () => {
    const p = prog([
      // засчитано сегодня — в конце, хоть ошибок и много
      att('done', false, 1),
      att('done', false, 1),
      att('done', false, 1),
      att('done', true, 0.1),
      // 2 ошибки
      att('two', false, 2),
      att('two', false, 2),
      // 1 ошибка, 1 день засчитан
      att('oneDay', false, 3),
      att('oneDay', true, 2),
      // 1 ошибка, 0 дней, ошибка свежее чем у old
      att('fresh', false, 1),
      att('old', false, 4),
    ]);
    expect(p.hard.map((w) => w.key)).toEqual(['two', 'fresh', 'old', 'oneDay', 'done']);
    expect(p.hard.find((w) => w.key === 'done')).toMatchObject({ errors: 3, recent: 4, total: 4, totalErrors: 3 });
  });

  it(`выход — на ${HARD_EXIT_DAYS}-й день, сегодняшний тоже считается`, () => {
    const p = prog([att('a', false, 2), att('a', true, 2), att('a', true, 1)]);
    expect(p.hard[0].cleanDays).toBe(2);
    expect(prog([att('a', false, 2), att('a', true, 2), att('a', true, 1), att('a', true, 0.1)]).hard).toEqual([]);
  });
});

describe('hardOrder', () => {
  const rng = () => 0.42;
  const map = (list: Attempt[]): HardMap => hardMap(prog(list).hard);

  it('по кругу слов, от самых трудных; без трудных слов — не берёт', () => {
    const hard = map([att('a', false, 1), att('a', false, 1), att('b', false, 1)]);
    const items = ['a1', 'a2', 'a3', 'b1', 'c1'];
    const out = hardOrder(items, (s) => [s[0]], hard, rng);
    expect(out.map((s) => s[0])).toEqual(['a', 'b', 'a', 'a']);
  });

  it('засчитанные сегодня — после всех остальных', () => {
    const hard = map([att('a', false, 1), att('a', false, 1), att('a', true, 0.1), att('b', false, 1)]);
    const out = hardOrder(shuffle(['a1', 'a2', 'b1', 'b2'], rng), (s) => [s[0]], hard, rng);
    expect(out.map((s) => s[0])).toEqual(['b', 'b', 'a', 'a']);
  });

  it('задание пары относится к самому трудному из двух слов', () => {
    const hard = map([att('a', false, 1), att('a', false, 1), att('b', false, 1)]);
    // 'ab' — пара: идёт за слово a; у b своё задание
    const out = hardOrder(['ab', 'b1'], (s) => (s === 'ab' ? ['a', 'b'] : ['b']), hard, rng);
    expect(out).toEqual(['ab', 'b1']);
  });
});

describe('recoveredPicks', () => {
  it('по одному заданию на слово, не больше n, в порядке списка', () => {
    const rec = new Map([
      ['a', 1],
      ['b', 1],
      ['c', 1],
    ]);
    expect(recoveredPicks(['x1', 'a1', 'a2', 'b1', 'c1'], (s) => [s[0]], rec, 2)).toEqual(['a1', 'b1']);
    expect(recoveredPicks(['a1'], (s) => [s[0]], new Map(), 2)).toEqual([]);
  });
});

describe('порядок внутри трудного слова', () => {
  const st = (status: 'error' | 'learning' | 'known', lastErrorTs?: number) =>
    ({ status, due: true, streakDays: 1, attempts: 1, firstTs: 0, lastTs: 0, ...(lastErrorTs ? { lastErrorTs } : {}) }) as const;

  it('taskPriority: ошибка → была ошибка → без ошибок → выучено', () => {
    expect(taskPriority(st('error', 1))).toBe(0);
    expect(taskPriority(st('learning', 1))).toBe(1);
    expect(taskPriority(undefined)).toBe(2);
    expect(taskPriority(st('learning'))).toBe(2);
    expect(taskPriority(st('known', 1))).toBe(3);
  });

  it('hardOrder ставит задания с ошибкой первыми внутри слова', () => {
    const hard = hardMap(wordProgress([att('a', false, 1)], (a) => a.itemId, NOW).hard);
    const prio: Record<string, number> = { a1: 3, a2: 0, a3: 2, a4: 1 };
    for (let i = 0; i < 5; i++) {
      const out = hardOrder(['a1', 'a2', 'a3', 'a4'], () => ['a'], hard, Math.random, (s) => prio[s]);
      expect(out).toEqual(['a2', 'a4', 'a3', 'a1']);
    }
  });

  it('hardWordCount — разные трудные слова в заданиях', () => {
    const hard = hardMap(wordProgress([att('a', false, 1), att('b', false, 1)], (a) => a.itemId, NOW).hard);
    expect(hardWordCount(['a', 'ab', 'c'], (s) => [...s], hard)).toEqual({ total: 2, left: 2 });
  });

  it('засчитанное сегодня слово остаётся в группе, но не в «осталось»', () => {
    const p = wordProgress([att('a', false, 1), att('b', false, 1), att('a', true, 0)], (a) => a.itemId, NOW);
    const hard = hardMap(p.hard);
    expect(hard.get('a')!.doneToday).toBe(true);
    expect(hardWordCount(['a', 'b'], (s) => [s], hard)).toEqual({ total: 2, left: 1 });
    // всё прорешано — группа не пустеет, засчитанные идут вторым кругом
    const p2 = wordProgress([att('a', false, 1), att('a', true, 0)], (a) => a.itemId, NOW);
    const h2 = hardMap(p2.hard);
    expect(hardWordCount(['a1'], () => ['a'], h2)).toEqual({ total: 1, left: 0 });
    expect(hardOrder(['a1', 'a2'], () => ['a'], h2, Math.random)).toHaveLength(2);
  });
});
