import { describe, expect, it } from 'vitest';
import { confusionOf, CONFUSIONS, focusOf, NO_FILTERS } from './confusions';
import rules from './data/rules.json';
import { buildExercises, DEFAULT_SETTINGS, isSentenceExercise, type SessionSettings } from './exercises';
import { bankForTest } from './testData';

const bank = bankForTest();
/** Детерминированный генератор — тест не должен зависеть от удачи */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('«Частая путаница»', () => {
  it('правила наборов есть в каталоге и не повторяются внутри набора', () => {
    const known = new Set(rules.map((r) => r.id));
    for (const c of CONFUSIONS) {
      expect(c.rules.filter((r) => !known.has(r)), c.id).toEqual([]);
      expect(new Set(c.rules).size, c.id).toBe(c.rules.length);
    }
  });

  it('в каждом наборе не меньше 50 предложений', () => {
    for (const c of CONFUSIONS) {
      const n = bank.sentences.filter((s) => s.slots.some((sl) => c.rules.includes(sl.rule))).length;
      expect(n, c.id).toBeGreaterThanOrEqual(50);
    }
  });

  it('набор узнаётся по правилам в любом порядке; часть правил — уже не набор', () => {
    for (const c of CONFUSIONS) {
      expect(confusionOf([...c.rules].reverse())?.id).toBe(c.id);
      expect(confusionOf(c.rules.slice(1))).toBeUndefined();
    }
    expect(confusionOf([])).toBeUndefined();
  });

  it('стороны набора в подходе — поровну', () => {
    for (const c of CONFUSIONS)
      for (const count of [10, 20])
        for (let seed = 1; seed <= 5; seed++) {
          const s: SessionSettings = { ...DEFAULT_SETTINGS, ...NO_FILTERS, rules: c.rules, count };
          const exs = buildExercises(bank, s, seeded(seed));
          expect(exs, c.id).toHaveLength(count);
          const bySide = new Map<number, number>();
          for (const e of exs) {
            if (!isSentenceExercise(e)) throw new Error('в наборе только предложения');
            const side = c.sideOf(e.slot);
            expect(side, `${c.id}: ${e.slot.rule}`).toBeGreaterThanOrEqual(0);
            bySide.set(side, (bySide.get(side) ?? 0) + 1);
          }
          const all = new Set(bank.sentences.flatMap((x) => x.slots.filter((sl) => c.rules.includes(sl.rule)).map(c.sideOf)));
          const max = Math.ceil(count / all.size);
          expect(all.size, c.id).toBeGreaterThan(1);
          for (const [side, n] of bySide) expect(n, `${c.id}, сторона ${side}`).toBeLessThanOrEqual(max);
        }
  });

  it('вкладка формы определяется по настройкам', () => {
    expect(focusOf(DEFAULT_SETTINGS)).toBe('all');
    expect(focusOf({ ...DEFAULT_SETTINGS, rules: CONFUSIONS[0].rules })).toBe('confusion');
    expect(focusOf({ ...DEFAULT_SETTINGS, rules: CONFUSIONS[0].rules, number: 'pl' })).toBe('custom');
    expect(focusOf({ ...DEFAULT_SETTINGS, rules: ['neg_genitive'] })).toBe('custom');
    expect(focusOf({ ...DEFAULT_SETTINGS, cases: ['B'] })).toBe('custom');
  });
});
