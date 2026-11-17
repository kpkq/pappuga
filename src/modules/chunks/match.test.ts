import { describe, expect, it } from 'vitest';
import { chunks } from './data';
import { isPair, makeRounds, splitRounds } from './match';

describe('matching stage', () => {
  it('splits into balanced rounds of at most 5', () => {
    const n = (k: number) => splitRounds(Array.from({ length: k }, (_, i) => i)).map((r) => r.length);
    expect(n(0)).toEqual([]);
    expect(n(5)).toEqual([5]);
    expect(n(7)).toEqual([4, 3]);
    expect(n(6)).toEqual([3, 3]);
    expect(n(10)).toEqual([5, 5]);
    expect(n(13)).toEqual([5, 4, 4]);
  });
  it('both columns hold the same phrases', () => {
    const rounds = makeRounds(chunks.slice(0, 10));
    expect(rounds.flatMap((r) => r.left)).toHaveLength(10);
    for (const r of rounds) expect(new Set(r.left.map((c) => c.id))).toEqual(new Set(r.right.map((c) => c.id)));
  });
  it('a pair matches by id or by the same translation', () => {
    const [a, b] = chunks;
    expect(isPair(a, a)).toBe(true);
    expect(isPair(a, b)).toBe(a.ru === b.ru);
    expect(isPair(a, { ...b, ru: a.ru })).toBe(true);
  });
});
