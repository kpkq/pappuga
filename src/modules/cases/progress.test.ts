import { describe, expect, it } from 'vitest';
import { computeStates } from '../../core/srs';
import type { Attempt } from '../../core/types';
import {
  ALL_MODES,
  isSentenceExercise,
  buildExercises,
  buildTwoPhase,
  countAvailable,
  DEFAULT_SETTINGS,
  gradeFindError,
  poolCounts,
  type FindErrorExercise,
  type SentenceExercise,
} from './exercises';
import { normalize, stripDiacritics } from './answer';
import { attemptKey, itemKey, skillOfMode } from './progress';
import { bankForTest } from './testData';

/** Настройки по умолчанию, но с режимом «Выбери форму» */
const CHOOSE = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const] };

const bank = bankForTest();
/**
 * Задания по предложениям — это слоты; но при всех частях речи пара «прилагательное + существительное»
 * — одно задание, поэтому слоты-прилагательные при существительном не считаем.
 */
const slotCount = bank.sentences.reduce(
  (n, s) => n + s.slots.filter((sl) => !(sl.pos === 'adj' && sl.agreesWith !== undefined)).length,
  0,
);
const DAY = 86_400_000;
const now = new Date(2026, 10, 14, 12).getTime();
let n = 0;
const att = (itemId: string, slot: number, mode: string, correct: boolean, ts: number): Attempt => ({
  id: String(n++),
  ts,
  module: 'cases',
  mode,
  itemId,
  slot,
  correct,
  expected: 'a',
  given: 'b',
  tags: [],
  ms: 1000,
});

const [s1, s2, s3] = bank.sentences;

describe('progress keys', () => {
  it('навык: выбор и ввод считаются раздельно', () => {
    expect(skillOfMode('choose-form')).toBe('recognition');
    expect(skillOfMode('mixed')).toBe('recognition');
    expect(skillOfMode('type-form')).toBe('production');
    expect(skillOfMode('find-error')).toBe('production');
    expect(attemptKey(att('a', 0, 'choose-case', true, now))).toBe(itemKey('recognition', 'a', 0));
    expect(attemptKey(att('a', 0, 'type-form', true, now))).toBe(itemKey('production', 'a', 0));
  });
});

describe('подбор по статусам', () => {
  const attempts = [
    att(s1.id, 0, 'choose-form', false, now - 1000), // ошибка
    att(s2.id, 0, 'choose-form', true, now - 2 * DAY), // верно позавчера → пора повторить
    att(s3.id, 0, 'choose-form', true, now - 1000), // верно сегодня → не сейчас
  ];
  const states = computeStates(attempts, attemptKey, now);

  it('poolCounts', () => {
    const c = poolCounts(bank, CHOOSE, states);
    expect(c).toMatchObject({ errors: 1, due: 1, rest: 1, learning: 2, new: slotCount - 3 });
  });

  it('статус выбора не влияет на режимы ввода', () => {
    const c = poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'] }, states);
    expect(c.new).toBe(slotCount);
  });

  it('умный подбор: сначала ошибка и повторение, сегодняшнее — в самом конце', () => {
    const exs = buildExercises(bank, { ...CHOOSE, count: 5 }, Math.random, states) as SentenceExercise[];
    const ids = exs.map((e) => e.sentence.id);
    expect(ids).toContain(s1.id);
    expect(ids).toContain(s2.id);
    expect(ids).not.toContain(s3.id);
  });

  it('группы «Ошибки» и «Повторение» и countAvailable', () => {
    const errs = buildExercises(bank, { ...CHOOSE, pool: 'errors' }, Math.random, states) as SentenceExercise[];
    expect(errs.map((e) => e.sentence.id)).toEqual([s1.id]);
    const due = buildExercises(bank, { ...CHOOSE, pool: 'due' }, Math.random, states) as SentenceExercise[];
    // «Повторение» — всё решённое верно: и с подошедшим сроком (s2), и решённое сегодня (s3), без ошибок
    expect(due.map((e) => e.sentence.id).sort()).toEqual([s2.id, s3.id].sort());
    expect(countAvailable(bank, { ...CHOOSE, pool: 'due' }, states)).toBe(2);
    expect(countAvailable(bank, { ...CHOOSE, pool: 'new' }, states)).toBe(slotCount - 3);
    expect(countAvailable(bank, { ...CHOOSE, pool: 'all' }, states)).toBe(slotCount);
  });

  it('у «Просклоняй» каждая клетка — отдельное задание', () => {
    // существительное: lexeme:<лемма>:<число>:<падеж>; у прилагательного — adj:<лемма>:<форма> (adjectives.test.ts)
    const [ex] = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['decline'], pos: ['noun'], count: 1 });
    expect(ex.mode === 'decline' && ex.itemId.split(':')).toHaveLength(4);
  });
});

describe('несколько режимов', () => {
  it('все режимы: в подходе разные режимы, предложение не повторяется', () => {
    // фиксированный генератор: со случайным изредка выпадало всего 3 режима из 6 (кандидатов «Просклоняй» намного больше)
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    // без прилагательных: их клетки «Просклоняй» ещё сильнее перевешивают остальные режимы
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ALL_MODES, pos: ['noun', 'pron'], count: 30 }, rng);
    expect(new Set(exs.map((e) => e.mode)).size).toBeGreaterThanOrEqual(4);
    const items = exs.map((e) => (isSentenceExercise(e) ? `${e.sentence.id}#${e.slotIdx}` : e.itemId));
    expect(new Set(items).size).toBe(items.length);
  });

  it('все режимы: «Просклоняй» не вытесняет остальные — доля по числу режимов', () => {
    for (let seed0 = 1; seed0 <= 5; seed0++) {
      let seed = seed0;
      const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ALL_MODES, count: 30 }, rng);
      expect(exs).toHaveLength(30);
      // 6 режимов: 4 с предложениями, «Просклоняй», «Местоимения» → 30 × 1/6 = 5
      expect(exs.filter((e) => e.mode === 'decline').length).toBeLessThanOrEqual(5);
      expect(exs.filter((e) => isSentenceExercise(e)).length).toBeGreaterThanOrEqual(20);
    }
  });

  it('фильтр правил отключает «Просклоняй» и «Местоимения»', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ALL_MODES, rules: ['prep_gen'], count: 30 });
    expect(exs.every((e) => isSentenceExercise(e) && e.slot.rule === 'prep_gen')).toBe(true);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['decline'], rules: ['prep_gen'] })).toBe(0);
  });

  it('countAvailable считает предложения, а не пары «предложение × режим»', () => {
    const one = countAvailable(bank, CHOOSE);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['choose-form', 'type-form'] })).toBe(one);
  });
});

describe('фильтр по числу', () => {
  it('ед. / мн. работает во всех режимах', () => {
    const pl = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ALL_MODES, number: 'pl', count: 40 });
    expect(pl.length).toBeGreaterThan(0);
    for (const e of pl) {
      if (e.mode === 'pronouns' && e.pronoun.reflexive) continue; // у się нет числа — подходит к любому
      const n = isSentenceExercise(e) ? e.slot.number : e.mode === 'decline' ? e.number : e.pronoun.number;
      expect(n).toBe('pl');
    }
    const decl = { ...DEFAULT_SETTINGS, modes: ['decline' as const] };
    const nouns = { ...decl, pos: ['noun' as const] };
    expect(countAvailable(bank, { ...nouns, number: 'sg' }) + countAvailable(bank, { ...nouns, number: 'pl' })).toBe(
      countAvailable(bank, nouns),
    );
    // у прилагательных одна форма может быть и ед., и мн. ч. (nowym — П. ед. и Д. мн.): с фильтром числа
    // склеенная клетка распадается, поэтому ед. + мн. ≥ все
    const adjs = { ...decl, pos: ['adj' as const] };
    expect(countAvailable(bank, { ...adjs, number: 'sg' }) + countAvailable(bank, { ...adjs, number: 'pl' })).toBeGreaterThan(
      countAvailable(bank, adjs),
    );
  });
});

describe('«Две фазы»', () => {
  it('фаза 1 — выбор, фаза 2 — ввод тех же предложений', () => {
    const { exercises, phaseSize } = buildTwoPhase(bank, { ...DEFAULT_SETTINGS, twoPhase: true, count: 10 });
    expect(phaseSize).toBe(10);
    expect(exercises).toHaveLength(20);
    const p1 = exercises.slice(0, 10);
    const p2 = exercises.slice(10);
    expect(p1.every((e) => e.mode === 'choose-form')).toBe(true);
    expect(p2.every((e) => e.mode === 'type-form')).toBe(true);
    const ids = (xs: typeof exercises) => xs.map((e) => `${e.sentence.id}#${e.slotIdx}`).sort();
    expect(ids(p2)).toEqual(ids(p1));
  });

  it('учитывает фильтры, игнорирует выбор режимов', () => {
    const { exercises } = buildTwoPhase(bank, {
      ...DEFAULT_SETTINGS,
      modes: ['decline'],
      twoPhase: true,
      rules: ['prep_gen'],
      count: 5,
    });
    expect(exercises.length).toBe(10);
    expect(exercises.every((e) => e.slot.rule === 'prep_gen')).toBe(true);
  });
});

describe('«Найди ошибку»', () => {
  const [ex] = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['find-error'], pos: ['noun'], count: 1 }) as FindErrorExercise[];

  it('подставляет один из дистракторов', () => {
    expect(ex.slot.distractors.map((d) => d.form)).toContain(ex.wrong.form);
  });

  it('не нашёл ошибку — неверно, тег error-missed', () => {
    const d = gradeFindError(ex, { found: false, clicked: 'tu' });
    expect(d).toMatchObject({ correct: false, given: 'tu' });
    expect(d.tags).toContain('error-missed');
    expect(d.givenCategory).toBeUndefined();
  });

  it('нашёл и исправил — верно; исправил не так — падеж введённой формы', () => {
    expect(gradeFindError(ex, { found: true, clicked: ex.wrong.form, typed: ex.slot.answer })).toMatchObject({
      correct: true,
      givenCategory: ex.slot.case,
    });
    // Не ошибка согласования и не «только диакритика» (sąsiadka вместо sąsiadką — это diacriticOnly, без падежа)
    const bare = (w: string) => stripDiacritics(normalize(w));
    const other = ex.slot.distractors.find(
      (d) => d.form !== ex.wrong.form && !d.gender && bare(d.form) !== bare(ex.slot.answer),
    )!;
    const d = gradeFindError(ex, { found: true, clicked: ex.wrong.form, typed: other.form });
    expect(d).toMatchObject({ correct: false, givenCategory: other.case });
    expect(d.tags).toContain('error-found');
  });
});
