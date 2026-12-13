import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { bank } from './data';
import { buildExercises, countAvailable, DEFAULT_SETTINGS, isSentenceExercise } from './exercises';
import { hardMap, hardWords } from './hardWords';

let seq = 0;
const att = (lemma: string, correct: boolean, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts: 1000 + seq,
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
const many = (lemma: string, pattern: string) => [...pattern].map((c) => att(lemma, c === '+'));

describe('hardWords', () => {
  it('считает ошибки только в последних 5 ответах', () => {
    const words = hardWords([
      // много старых ошибок, потом 5 верных — уже не трудное
      ...many('stary', '-----------+++++'),
      // первая же ошибка — 1 из 1, не «100%», а одна ошибка
      ...many('nowy', '-'),
      // 3 из последних 5
      ...many('trudny', '++++-+--'),
    ]);
    expect(words.map((w) => [w.lemma, w.errors, w.recent])).toEqual([
      ['trudny', 3, 5],
      ['nowy', 1, 1],
    ]);
    expect(words[0]).toMatchObject({ total: 8, totalErrors: 3 });
  });

  it('при равенстве — где ошибка свежее', () => {
    const words = hardWords([...many('a', '-+'), ...many('b', '-+')]);
    expect(words.map((w) => w.lemma)).toEqual(['b', 'a']);
  });

  it('чужие модули и ответы без леммы не считаются', () => {
    expect(hardWords([att('x', false, { module: 'chunks' }), att('y', false, { tags: [] })])).toEqual([]);
  });
});

describe('группа «Трудные слова»', () => {
  const s0 = bank.sentences[0];
  const lemma = s0.slots[0].lemma;
  const hard = hardMap(hardWords(many(lemma, '--')));
  const settings = { ...DEFAULT_SETTINGS, pool: 'hard' as const, count: 10 };

  it('берёт только задания с трудными словами', () => {
    const n = countAvailable(bank, settings, new Map(), hard);
    expect(n).toBeGreaterThan(0);
    const exs = buildExercises(bank, settings, Math.random, new Map(), undefined, hard);
    expect(exs.length).toBe(Math.min(10, n));
    for (const e of exs) {
      expect(isSentenceExercise(e)).toBe(true);
      if (isSentenceExercise(e)) {
        const lemmas = [e.sentence.slots[e.slotIdx].lemma, ...(e.pair ? [e.sentence.slots[e.pair.slotIdx].lemma] : [])];
        expect(lemmas).toContain(lemma);
      }
    }
  });

  it('без трудных слов — пусто', () => {
    expect(countAvailable(bank, settings, new Map(), new Map())).toBe(0);
    expect(buildExercises(bank, settings, Math.random, new Map(), undefined, new Map())).toEqual([]);
  });

  it('разные слова идут по кругу: самое трудное не занимает весь подход', () => {
    const lemmas = [...new Set(bank.sentences.flatMap((x) => x.slots.map((sl) => sl.lemma)))].slice(0, 3);
    const h = hardMap(hardWords([...many(lemmas[0], '---'), ...many(lemmas[1], '-'), ...many(lemmas[2], '-')]));
    const exs = buildExercises(bank, { ...settings, count: 3 }, Math.random, new Map(), undefined, h);
    const got = new Set(
      exs.flatMap((e) =>
        isSentenceExercise(e)
          ? [e.sentence.slots[e.slotIdx].lemma, ...(e.pair ? [e.sentence.slots[e.pair.slotIdx].lemma] : [])]
          : [],
      ),
    );
    for (const l of lemmas) expect(got).toContain(l);
  });
});
