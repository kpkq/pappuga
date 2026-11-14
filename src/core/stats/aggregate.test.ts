import { describe, expect, it } from 'vitest';
import type { Attempt } from '../types';
import { byPrefix, confusion, daily, overall, streak, weakSpots, withWithout } from './aggregate';

let n = 0;
const DAY = 86_400_000;
const base = new Date(2026, 10, 14, 12).getTime();

function att(correct: boolean, tags: string[], extra: Partial<Attempt> = {}): Attempt {
  return {
    id: String(n++),
    ts: base,
    module: 'cases',
    mode: 'choose-form',
    itemId: 'x',
    correct,
    expected: 'a',
    given: 'b',
    tags,
    ms: 1000,
    ...extra,
  };
}

const data: Attempt[] = [
  att(true, ['case:D', 'rule:neg_genitive']),
  att(false, ['case:D', 'rule:neg_genitive', 'exception'], { givenCategory: 'B' }),
  att(false, ['case:D', 'rule:prep_gen'], { givenCategory: 'B' }),
  att(false, ['case:Ms', 'rule:location_loc'], { givenCategory: 'B' }),
  att(true, ['case:Ms', 'rule:location_loc', 'exception']),
];

describe('aggregate', () => {
  it('overall', () => {
    expect(overall(data)).toMatchObject({ total: 5, correct: 2, accuracy: 0.4 });
    expect(overall([]).accuracy).toBe(0);
  });

  it('byPrefix', () => {
    const cases = Object.fromEntries(byPrefix(data, 'case').map((b) => [b.key, b]));
    expect(cases.D).toMatchObject({ total: 3, correct: 1 });
    expect(cases.Ms).toMatchObject({ total: 2, correct: 1 });
  });

  it('withWithout', () => {
    const r = withWithout(data, 'exception');
    expect(r.with).toMatchObject({ total: 2, correct: 1 });
    expect(r.without).toMatchObject({ total: 3, correct: 1 });
  });

  it('confusion считает только ошибки', () => {
    expect(confusion(data, 'case')).toEqual({ D: { B: 2 }, Ms: { B: 1 } });
  });

  it('weakSpots учитывает минимум попыток и сортирует по худшим', () => {
    const spots = weakSpots(data, { prefixes: ['case', 'rule'], plainTags: ['exception'], minAttempts: 2 });
    expect(spots.map((s) => s.tag)).toEqual(['case:D', 'case:Ms', 'rule:neg_genitive', 'rule:location_loc', 'exception']);
    expect(weakSpots(data, { prefixes: ['case'], minAttempts: 3 }).map((s) => s.tag)).toEqual(['case:D']);
  });

  it('daily и streak', () => {
    const multi = [
      att(true, [], { ts: base }),
      att(false, [], { ts: base - DAY }),
      att(true, [], { ts: base - 3 * DAY }),
    ];
    expect(daily(multi).map((d) => d.total)).toEqual([1, 1, 1]);
    expect(streak(multi, base)).toBe(2);
    expect(streak(multi, base + DAY)).toBe(2); // сегодня ещё не занимался
    expect(streak(multi, base + 2 * DAY)).toBe(0);
  });
});
