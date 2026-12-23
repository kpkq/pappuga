import { describe, expect, it } from 'vitest';
import { NO_WORDS } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { bank } from './data';
import { buildExercises, countAvailable, DEFAULT_SETTINGS, isSentenceExercise, poolCounts } from './exercises';
import { caseStates } from './prefs';

/** Настройки по умолчанию, но с режимом «Выбери форму» */
const CHOOSE = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const] };

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
const att = (itemId: string, slot: number, correct: boolean, ts: number): Attempt => ({
  id: `e${seq++}`,
  ts,
  module: 'cases',
  mode: 'choose-form',
  itemId,
  slot,
  correct,
  expected: 'x',
  given: 'x',
  tags: [],
  ms: 1000,
});

// одиночные слоты без пары — чтобы задание было ровно одним ключом
const single = bank.sentences.filter((s) => s.slots.length === 1).slice(0, 3);
const [fixed, old, open] = single.map((s) => s.id);
const data = [
  // ошибся и исправил сегодня — в «Ошибках»
  att(fixed, 0, false, NOW - 2000),
  att(fixed, 0, true, NOW - 1000),
  // ошибся и исправил вчера — уже нет
  att(old, 0, false, NOW - DAY),
  att(old, 0, true, NOW - DAY + 1000),
  // не исправил — в «Ошибках»
  att(open, 0, false, NOW - DAY),
];
const states = caseStates(data, NOW);
const settings = { ...CHOOSE, pool: 'errors' as const, count: 10 };

describe('группа «Ошибки» у падежей', () => {
  it('ошибки сегодня, даже исправленные, и неисправленные', () => {
    expect(countAvailable(bank, settings, states, NO_WORDS, NOW)).toBe(2);
    const exs = buildExercises(bank, settings, Math.random, states, undefined, NO_WORDS, NOW);
    const ids = exs.map((e) => (isSentenceExercise(e) ? e.sentence.id : e.itemId)).sort();
    expect(ids).toEqual([fixed, open].sort());
  });

  it('полоска прогресса: исправленная сегодня ошибка — в «ошибках», не в «изучается»', () => {
    const c = poolCounts(bank, CHOOSE, states, NOW);
    expect(c.errors).toBe(2);
    expect(c.learning).toBe(1); // old
    expect(c.total).toBe(c.new + c.errors + c.learning + c.known);
  });
});
