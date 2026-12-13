import { describe, expect, it } from 'vitest';
import type { Attempt } from '../types';
import { activityByDay } from './activity';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
const att = (correct: boolean, daysAgo: number, extra: Partial<Attempt> = {}): Attempt => ({
  id: `x${seq++}`,
  ts: NOW - daysAgo * DAY,
  module: 'cases',
  mode: 'choose-form',
  itemId: 'a',
  correct,
  expected: 'x',
  given: 'x',
  tags: [],
  ms: 1000,
  ...extra,
});

describe('activityByDay', () => {
  it('задания по дням, пустые дни — нули, не короче недели', () => {
    const days = activityByDay([att(true, 0), att(false, 0), att(true, 2)], NOW);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toMatchObject({ total: 2, correct: 1 });
    expect(days.at(-2)).toMatchObject({ total: 0, correct: 0 });
    expect(days.at(-3)).toMatchObject({ total: 1, correct: 1 });
  });

  it('пара «прил. + сущ.» — одно задание; ошибка в части — задание неверное', () => {
    const main = att(true, 0);
    const days = activityByDay([main, att(false, 0, { partOf: main.id })], NOW);
    expect(days.at(-1)).toMatchObject({ total: 1, correct: 0 });
  });

  it('не длиннее 30 дней', () => {
    expect(activityByDay([att(true, 100)], NOW)).toHaveLength(30);
  });
});
