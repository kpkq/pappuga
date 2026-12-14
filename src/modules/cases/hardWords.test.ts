import { describe, expect, it } from 'vitest';
import { NO_WORDS, RECOVERED_SLOTS, wordSets } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { bank } from './data';
import {
  buildExercises,
  countAvailable,
  DEFAULT_SETTINGS,
  hardWordsAvailable,
  hardWordsElsewhere,
  isSentenceExercise,
} from './exercises';
import { caseWords } from './hardWords';
import { caseStates } from './prefs';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 20, 12).getTime();
let seq = 0;
const att = (lemma: string, correct: boolean, daysAgo = 1, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts: NOW - daysAgo * DAY + seq,
  module: 'cases',
  mode: 'choose-form',
  itemId: 'x',
  correct,
  expected: 'x',
  given: 'x',
  tags: [`lemma:${lemma}`],
  ms: 1000,
  ...extra,
});
const lemmasOf = (e: ReturnType<typeof buildExercises>[number]) =>
  isSentenceExercise(e)
    ? [e.sentence.slots[e.slotIdx].lemma, ...(e.pair ? [e.sentence.slots[e.pair.slotIdx].lemma] : [])]
    : e.mode === 'decline'
      ? [e.adjective?.lemma ?? e.lexeme.lemma]
      : [];

describe('caseWords', () => {
  it('слово — лемма; чужие модули и ответы без леммы не считаются', () => {
    const p = caseWords([att('kot', false), att('x', false, 1, { module: 'chunks' }), att('y', false, 1, { tags: [] })], NOW);
    expect(p.hard.map((w) => w.key)).toEqual(['kot']);
  });
});

describe('группа «Трудные слова»', () => {
  const lemma = bank.sentences[0].slots[0].lemma;
  const words = wordSets(caseWords([att(lemma, false), att(lemma, false)], NOW));
  const settings = { ...DEFAULT_SETTINGS, pool: 'hard' as const, count: 10 };

  it('берёт только задания с трудными словами', () => {
    const n = countAvailable(bank, settings, new Map(), words, NOW);
    expect(n).toBeGreaterThan(0);
    const exs = buildExercises(bank, settings, Math.random, new Map(), undefined, words, NOW);
    expect(exs.length).toBe(Math.min(10, n));
    for (const e of exs) expect(lemmasOf(e)).toContain(lemma);
  });

  it('уважает выбранные режимы, как и остальные группы', () => {
    const modes = ['choose-form', 'find-error'] as const;
    const exs = buildExercises(bank, { ...settings, modes: [...modes] }, Math.random, new Map(), undefined, words, NOW);
    expect(exs.length).toBeGreaterThan(0);
    for (const e of exs) expect(modes).toContain(e.mode);
  });

  it('не засчитанные в невыбранных режимах — подсказка, какие включить', () => {
    // слово только из таблиц «Просклоняй»: в предложениях его нет
    const inSentences = new Set(bank.sentences.flatMap((x) => x.slots.map((sl) => sl.lemma)));
    const only = bank.lexemes.find((l) => !inSentences.has(l.lemma))!;
    const w = wordSets(caseWords([att(only.lemma, false)], NOW));
    const s = { ...settings, modes: ['type-form' as const] };
    expect(hardWordsAvailable(bank, s, w)).toEqual({ total: 0, left: 0 });
    expect(hardWordsElsewhere(bank, s, w, ['type-form', 'decline', 'pronouns'])).toEqual([{ mode: 'decline', words: 1 }]);
    // засчитанное сегодня — уже не «ждёт»
    const done = wordSets(caseWords([att(only.lemma, false), att(only.lemma, true, 0)], NOW));
    expect(hardWordsElsewhere(bank, s, done, ['decline'])).toEqual([]);
  });

  it('без трудных слов — пусто', () => {
    expect(countAvailable(bank, settings, new Map(), NO_WORDS, NOW)).toBe(0);
    expect(buildExercises(bank, settings, Math.random, new Map(), undefined, NO_WORDS, NOW)).toEqual([]);
  });

  it('разные слова идут по кругу: самое трудное не занимает весь подход', () => {
    const lemmas = [...new Set(bank.sentences.flatMap((x) => x.slots.map((sl) => sl.lemma)))].slice(0, 3);
    const w = wordSets(
      caseWords([att(lemmas[0], false), att(lemmas[0], false), att(lemmas[1], false), att(lemmas[2], false)], NOW),
    );
    const exs = buildExercises(bank, { ...settings, count: 3 }, Math.random, new Map(), undefined, w, NOW);
    const got = new Set(exs.flatMap(lemmasOf));
    for (const l of lemmas) expect(got).toContain(l);
  });
});

describe('«Умная»: недавно трудные слова', () => {
  // все одиночные предложения решены верно давно (повторение не подошло), кроме слов-«выпускников»
  const single = bank.sentences.filter((s) => s.slots.length === 1);
  const solved = single.map((s) => ({
    id: `s${seq++}`,
    ts: NOW - 2 * DAY,
    module: 'cases' as const,
    mode: 'choose-form' as const,
    itemId: s.id,
    slot: 0,
    correct: true,
    expected: 'x',
    given: 'x',
    tags: [`lemma:${s.slots[0].lemma}`],
    ms: 1000,
  }));
  const recoveredLemmas = [...new Set(single.map((s) => s.slots[0].lemma))].slice(-3);
  const exitHistory = recoveredLemmas.flatMap((l) => [att(l, false, 5), att(l, true, 5), att(l, true, 4), att(l, true, 3)]);
  const all = [...solved, ...exitHistory];
  const settings = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const], count: 10 };

  it(`даёт им до ${RECOVERED_SLOTS} мест в подходе`, () => {
    const words = wordSets(caseWords(all, NOW));
    expect([...words.recovered.keys()].sort()).toEqual([...recoveredLemmas].sort());
    const smart = { newQuota: 0, newLeft: 0 };
    const states = caseStates(all, NOW);
    for (let i = 0; i < 5; i++) {
      const exs = buildExercises(bank, settings, Math.random, states, smart, words, NOW);
      const hits = exs.filter((e) => lemmasOf(e).some((l) => recoveredLemmas.includes(l)));
      expect(hits.length).toBeGreaterThanOrEqual(RECOVERED_SLOTS);
    }
  });
});

describe('«Трудные слова»: внутри слова — сначала предложение с ошибкой', () => {
  it('задание с неверным последним ответом идёт первым', () => {
    const sentences = bank.sentences.filter((s) => s.slots.length === 1);
    const lemma = sentences.map((s) => s.slots[0].lemma).find((l) => sentences.filter((s) => s.slots[0].lemma === l).length >= 3)!;
    const own = sentences.filter((s) => s.slots[0].lemma === lemma);
    const wrong = own[own.length - 1];
    const list: Attempt[] = [
      // остальные предложения слова решены верно, одно — с ошибкой
      ...own.slice(0, -1).map((s) => att(lemma, true, 2, { itemId: s.id, slot: 0, mode: 'type-form' })),
      att(lemma, false, 1, { itemId: wrong.id, slot: 0, mode: 'type-form' }),
    ];
    const words = wordSets(caseWords(list, NOW));
    const states = caseStates(list, NOW);
    const s1 = { ...DEFAULT_SETTINGS, modes: ['type-form' as const], pool: 'hard' as const, count: 1 };
    for (let i = 0; i < 5; i++) {
      const [e] = buildExercises(bank, s1, Math.random, states, undefined, words, NOW);
      expect(isSentenceExercise(e) && e.sentence.id).toBe(wrong.id);
    }
    expect(hardWordsAvailable(bank, s1, words)).toEqual({ total: 1, left: 1 });
  });
});
