import { describe, expect, it } from 'vitest';
import { computeStates } from '../../core/srs';
import { levelThresholds } from '../../core/stats/levels';
import type { Attempt } from '../../core/types';
import { bank } from './data';
import { tasksOf } from './exercises';
import { taskHistory, taskLevels } from './levels';
import { attemptKey, itemKey } from './progress';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 1, 12).getTime();
const th = levelThresholds({ intervals: [1, 3, 7, 14, 30], knownAfterDays: 3 });

let seq = 0;
const att = (mode: string, itemId: string, slot: number | undefined, correct: boolean, day: number): Attempt => ({
  id: `a${seq++}`,
  ts: T0 + day * DAY,
  module: 'cases',
  mode,
  itemId,
  slot,
  correct,
  expected: 'x',
  given: 'x',
  tags: [],
  ms: 1000,
});
const states = (list: Attempt[], end = T0 + 40 * DAY) =>
  computeStates(list, attemptKey, end, { intervals: [1, 3, 7, 14, 30] });

describe('уровни памяти падежей', () => {
  it('наборы заданий не пусты и не пересекаются', () => {
    const choice = tasksOf(bank, 'choice').map((x) => x.key);
    const typing = tasksOf(bank, 'typing').map((x) => x.key);
    const tables = tasksOf(bank, 'tables').map((x) => x.key);
    expect(choice.length).toBeGreaterThan(0);
    expect(typing.length).toBeGreaterThan(0);
    expect(tables.length).toBeGreaterThan(typing.length);
    expect(choice.every((k) => k.startsWith('recognition|'))).toBe(true);
    expect(new Set([...typing, ...tables]).size).toBe(typing.length + tables.length);
  });

  it('пара — одно задание, уровень — худший из двух слов', () => {
    const pair = tasksOf(bank, 'typing').find((x) => x.extraKeys?.length)!;
    expect(pair).toBeDefined();
    const [, id, nounSlot] = pair.key.split('|');
    const adjSlot = Number(pair.extraKeys![0].split('|')[2]);
    const list = [0, 1, 2].map((d) => att('type-form', id, Number(nounSlot), true, d));
    list.push(att('type-form', id, adjSlot, false, 3));
    const lv = taskLevels([pair], states(list), th);
    expect(lv.learning).toEqual([pair.key]);
    expect(lv.known).toEqual([]);
  });

  it('динамика по дням', () => {
    const task = { key: itemKey('recognition', 's1', 0) };
    // в срок: сегодня, через 1 день, ещё через 3 (интервалы падежей 1 → 3 → 7 …); день 3 — ответа нет
    const list = [0, 1, 4].map((d) => att('choose-form', 's1', 0, true, d));
    const hist = taskHistory(list, [task], (upto, end) => states(upto, end), th, T0 + 4 * DAY);
    expect(hist).toHaveLength(7);
    expect(
      hist.slice(-5).map((d) => (Object.keys(d.counts) as (keyof typeof d.counts)[]).find((k) => d.counts[k])),
    ).toEqual(['learning', 'almost', 'almost', 'almost', 'known']);
  });
});

describe('ошибки за день', () => {
  it('считаются все неверные ответы дня, повторные тоже, только по своему набору', () => {
    const task = { key: itemKey('recognition', 's1', 0) };
    const list = [
      att('choose-form', 's1', 0, false, 2),
      att('choose-form', 's1', 0, false, 2),
      att('choose-form', 's1', 0, true, 2),
      att('type-form', 's1', 0, false, 2), // другой навык — не в этом наборе
      att('choose-form', 's1', 0, false, 1),
    ];
    const hist = taskHistory(list, [task], (upto, end) => states(upto, end), th, T0 + 2 * DAY);
    expect(hist.at(-1)!.counts.error).toBe(2);
    expect(hist.at(-2)!.counts.error).toBe(1);
    expect(hist.at(-1)!.counts.learning).toBe(1);
  });
});
