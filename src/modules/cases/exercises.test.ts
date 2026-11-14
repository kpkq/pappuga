import { describe, expect, it } from 'vitest';
import { bankForTest } from './testData';
import {
  buildExercises,
  candidateSlots,
  DEFAULT_SETTINGS,
  gradeChooseCase,
  gradeChooseForm,
  rebuildExercises,
  triggerBase,
  type ChooseCaseExercise,
  type ChooseFormExercise,
  type SentenceExercise,
} from './exercises';

// детерминированный генератор для повторяемых тестов
const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const bank = bankForTest();
const all = bank.sentences;

describe('candidateSlots', () => {
  it('фильтрует по падежам, правилам и исключениям', () => {
    expect(candidateSlots(all, { cases: [], rules: [], onlyExceptions: false })).toHaveLength(all.length);
    const d = candidateSlots(all, { cases: ['D'], rules: [], onlyExceptions: false });
    expect(d.every(({ sentence, slotIdx }) => sentence.slots[slotIdx].case === 'D')).toBe(true);
    const ex = candidateSlots(all, { cases: [], rules: [], onlyExceptions: true });
    expect(ex.every(({ sentence, slotIdx }) => sentence.slots[slotIdx].exception)).toBe(true);
    const r = candidateSlots(all, { cases: [], rules: ['motion_acc'], onlyExceptions: false });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every(({ sentence }) => sentence.slots[0].rule === 'motion_acc')).toBe(true);
  });
});

describe('buildExercises', () => {
  it('не больше count и без повторов', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, count: 10 }, seeded()) as SentenceExercise[];
    expect(exs).toHaveLength(10);
    expect(new Set(exs.map((e) => e.sentence.id)).size).toBe(10);
  });

  it('если заданий меньше, чем count, — отдаёт сколько есть', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, count: 1000 }, seeded());
    expect(exs).toHaveLength(all.length);
  });

  it('в «Выбери форму» 4 варианта, ровно один верный, ответ среди них', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, count: 30 }, seeded()) as ChooseFormExercise[];
    for (const e of exs) {
      expect(e.options).toHaveLength(4);
      expect(e.options.filter((o) => o.correct)).toHaveLength(1);
      expect(e.options.find((o) => o.correct)!.form).toBe(e.slot.answer);
    }
  });

  it('микс даёт оба режима и теги режима', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['choose-form', 'choose-case'], count: 30 }, seeded(7));
    const modes = new Set(exs.map((e) => e.mode));
    expect(modes).toEqual(new Set(['choose-form', 'choose-case']));
    for (const e of exs) expect(e.tags).toContain(`mode:${e.mode}`);
  });

  it('rebuildExercises сохраняет набор заданий', () => {
    const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, count: 5 }, seeded()) as SentenceExercise[];
    const again = rebuildExercises(exs, seeded(3)) as SentenceExercise[];
    expect(again.map((e) => e.sentence.id).sort()).toEqual(exs.map((e) => e.sentence.id).sort());
  });
});

describe('оценка ответа', () => {
  it('«Выбери форму»: неверный вариант записывает падеж дистрактора', () => {
    const [e] = buildExercises(bank, { ...DEFAULT_SETTINGS, count: 1 }, seeded()) as ChooseFormExercise[];
    const wrong = e.options.find((o) => !o.correct)!;
    const d = gradeChooseForm(e, wrong);
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBe(wrong.case);
    expect(d.expected).toBe(e.slot.answer);
    expect(d.module).toBe('cases');
    expect(gradeChooseForm(e, e.options.find((o) => o.correct)!).correct).toBe(true);
  });

  it('«Определи падеж»', () => {
    const [e] = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['choose-case'], count: 1 }, seeded()) as ChooseCaseExercise[];
    expect(gradeChooseCase(e, e.slot.case).correct).toBe(true);
    const other = e.slot.case === 'M' ? 'D' : 'M';
    const d = gradeChooseCase(e, other);
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBe(other);
  });
});

describe('triggerBase', () => {
  it('убирает пометки в скобках', () => {
    expect(triggerBase('na (куда?)')).toBe('na');
    expect(triggerBase('nie mam')).toBe('nie mam');
  });
});
