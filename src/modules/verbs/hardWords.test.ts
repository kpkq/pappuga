import { describe, expect, it } from 'vitest';
import { NO_WORDS, RECOVERED_SLOTS, wordSets } from '../../core/hardWords';
import type { ItemState } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { candidates, DEFAULT_VERB_SETTINGS, HARD_MODES, MODULE, pickCandidates, stateKey, type StateMap } from './exercises';
import { verbWords } from './hardWords';
import { JESC, PISAC, ZAMKNAC } from './testData';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
const att = (lemma: string, correct: boolean, daysAgo: number, module = MODULE): Attempt => ({
  id: `v${seq++}`,
  ts: NOW - daysAgo * DAY + seq,
  module,
  mode: 'conjugate',
  itemId: `verb:${lemma}:x`,
  correct,
  expected: 'x',
  given: 'x',
  tags: [`lemma:${lemma}`],
  ms: 1000,
});
const VERBS = [ZAMKNAC, PISAC, JESC];
const S = { ...DEFAULT_VERB_SETTINGS, modes: ['conjugate' as const], top: 0, count: 10 };

describe('«Трудные слова» у глаголов', () => {
  it('слово — инфинитив; чужие модули не считаются', () => {
    const p = verbWords([att(PISAC.lemma, false, 1), att(JESC.lemma, false, 1, 'cases')], NOW);
    expect(p.hard.map((w) => w.key)).toEqual([PISAC.lemma]);
  });

  it('группа «Трудные слова» — только формы трудных глаголов', () => {
    const words = wordSets(verbWords([att(PISAC.lemma, false, 1)], NOW));
    const got = pickCandidates(VERBS, { ...S, pool: 'hard' }, Math.random, new Map(), { words, now: NOW });
    expect(got.length).toBeGreaterThan(0);
    expect(new Set(got.map((c) => c.verb.lemma))).toEqual(new Set([PISAC.lemma]));
    expect(pickCandidates(VERBS, { ...S, pool: 'hard' }, Math.random, new Map(), { words: NO_WORDS })).toEqual([]);
  });

  it('«Трудные слова» — только режимы с вводом, даже если выбран выбор формы', () => {
    const words = wordSets(verbWords([att(PISAC.lemma, false, 1)], NOW));
    const s = { ...S, modes: ['choose-form' as const, 'identify' as const], pool: 'hard' as const };
    const got = pickCandidates(VERBS, s, Math.random, new Map(), { words, now: NOW });
    expect(got.length).toBeGreaterThan(0);
    for (const c of got) expect(HARD_MODES).toContain(c.mode);
  });

  it(`«Умная»: недавно трудный глагол получает до ${RECOVERED_SLOTS} мест сразу после ошибок`, () => {
    // всё уже решено и стоит на повторении; JESC недавно вышел из трудных
    const states: StateMap = new Map();
    for (const c of candidates(VERBS, S, 'conjugate'))
      states.set(stateKey(c.mode, c.verb.lemma, c.cell), {
        status: 'learning',
        due: true,
        streakDays: 1,
        attempts: 1,
        firstTs: NOW - DAY,
        lastTs: NOW - DAY,
      } as ItemState);
    const words = wordSets(
      verbWords([att(JESC.lemma, false, 5), att(JESC.lemma, true, 5), att(JESC.lemma, true, 4), att(JESC.lemma, true, 3)], NOW),
    );
    expect(words.recovered.has(JESC.lemma)).toBe(true);
    const got = pickCandidates(VERBS, S, Math.random, states, { words, now: NOW, smart: { newQuota: 0, newLeft: 0 } });
    // по одному заданию на слово: у JESC одно место — первое
    expect(got[0].verb.lemma).toBe(JESC.lemma);
    expect(got.length).toBe(candidates(VERBS, S, 'conjugate').length); // ничего не потеряно и не задвоено
  });
});
