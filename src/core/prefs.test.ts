import { afterEach, describe, expect, it, vi } from 'vitest';
import { clampInt, nearestCount, parseIntervals, prefsStore, sanitizeCountChoices, sanitizeIntervals } from './prefs';
import { computeStates, introducedToday, newLeftToday, smartNewQuota, type ItemState } from './srs';
import type { Attempt } from './types';

describe('проверка значений', () => {
  it('интервалы: по возрастанию, целые, 1…365', () => {
    expect(parseIntervals('1, 3, 7')).toEqual([1, 3, 7]);
    expect(parseIntervals('1-2-2-5')).toEqual([1, 2, 2, 5]);
    expect(parseIntervals('3, 1')).toBeNull();
    expect(parseIntervals('0, 1')).toBeNull();
    expect(parseIntervals('a')).toBeNull();
    expect(parseIntervals('')).toBeNull();
    expect(sanitizeIntervals('x', [1])).toEqual([1]);
  });

  it('числа и длины подхода', () => {
    expect(clampInt(12, 0, 10, 5)).toBe(10);
    expect(clampInt('3', 0, 10, 5)).toBe(5);
    expect(sanitizeCountChoices([30, 7, 10], [10])).toEqual([10, 30]);
    expect(sanitizeCountChoices([7], [10])).toEqual([10]);
    expect(nearestCount(20, [10, 30, 50])).toBe(10);
    expect(nearestCount(40, [10, 50])).toBe(50);
  });
});

describe('prefsStore', () => {
  const mem = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  });
  afterEach(() => mem.clear());
  const store = prefsStore('t', { n: 5, flag: true, list: [1, 2] }, (p) => ({ ...p, n: clampInt(p.n, 0, 10, 5) }));

  it('пусто — умолчания; сохранённое сливается с умолчаниями', () => {
    expect(store.load()).toEqual({ n: 5, flag: true, list: [1, 2] });
    mem.set('t', JSON.stringify({ n: 7 }));
    expect(store.load()).toEqual({ n: 7, flag: true, list: [1, 2] });
  });

  it('чужой тип и лишние поля отбрасываются, границы применяются', () => {
    mem.set('t', JSON.stringify({ n: 99, flag: 'yes', list: 3, extra: 1 }));
    expect(store.load()).toEqual({ n: 10, flag: true, list: [1, 2] });
    mem.set('t', '{битый');
    expect(store.load().n).toBe(5);
  });

  it('сохранить и сбросить', () => {
    store.save({ n: 2, flag: false, list: [] });
    expect(store.load()).toEqual({ n: 2, flag: false, list: [] });
    expect(store.reset()).toEqual({ n: 5, flag: true, list: [1, 2] });
    expect(mem.has('t')).toBe(false);
  });
});

describe('параметры повторения и подбора', () => {
  const DAY = 86_400_000;
  const t0 = new Date(2026, 10, 10, 12).getTime();
  let n = 0;
  const att = (itemId: string, correct: boolean, ts: number): Attempt => ({
    id: String(n++),
    ts,
    module: 'cases',
    mode: 'choose-form',
    itemId,
    correct,
    expected: 'a',
    given: 'b',
    tags: [],
    ms: 1000,
  });
  const key = (a: Attempt) => a.itemId;

  it('порог «выучено» берётся из параметра', () => {
    const list = [att('x', true, t0), att('x', true, t0 + DAY)];
    expect(computeStates(list, key, t0 + DAY).get('x')!.status).toBe('learning');
    expect(computeStates(list, key, t0 + DAY, { knownAfterDays: 2 }).get('x')!.status).toBe('known');
  });

  it('новые за сегодня: первая попытка сегодня, вчерашние не считаются', () => {
    const states = computeStates(
      [att('old', true, t0 - DAY), att('old', true, t0), att('a', true, t0), att('b', false, t0)],
      key,
      t0,
    );
    expect(introducedToday(states, t0)).toBe(2);
  });

  it('новые за сегодня: несколько ключей одного задания — одно задание', () => {
    const st: ItemState = { status: 'learning', due: false, streakDays: 1, attempts: 1, firstTs: t0, lastTs: t0 };
    const states = new Map([
      ['choice|c1', st],
      ['input|c1', st],
    ]);
    expect(introducedToday(states, t0, (k) => k.split('|')[1])).toBe(1);
  });

  it('лимит в день и квота', () => {
    expect(newLeftToday(0, 100)).toBe(Infinity);
    expect(newLeftToday(10, 3)).toBe(7);
    expect(newLeftToday(10, 12)).toBe(0);
    expect(smartNewQuota(10, 3)).toBe(3);
    expect(smartNewQuota(4, 5)).toBe(2);
    expect(smartNewQuota(10, 0)).toBe(0);
  });
});
