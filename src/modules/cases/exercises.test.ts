import { describe, expect, it } from 'vitest';
import type { ItemState } from '../../core/srs';
import { itemKey } from './progress';
import { bankForTest } from './testData';
import {
  buildExercises,
  candidateSlots,
  DEFAULT_SETTINGS,
  SMART_NEW_QUOTA,
  gradeChooseCase,
  gradeChooseForm,
  rebuildExercises,
  triggerBase,
  type ChooseCaseExercise,
  type ChooseFormExercise,
  type SentenceExercise,
} from './exercises';

/** Настройки по умолчанию, но с режимом «Выбери форму» */
const CHOOSE = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const] };

// детерминированный генератор для повторяемых тестов
const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const bank = bankForTest();
const all = bank.sentences;
/** Заданий-слотов больше, чем предложений: прилагательное — второй слот. */
const slotCount = all.reduce((n, s) => n + s.slots.length, 0);

describe('candidateSlots', () => {
  it('фильтрует по падежам, правилам и исключениям', () => {
    expect(candidateSlots(all, { cases: [], rules: [], onlyExceptions: false })).toHaveLength(slotCount);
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
    const exs = buildExercises(bank, { ...CHOOSE, count: 10 }, seeded()) as SentenceExercise[];
    expect(exs).toHaveLength(10);
    expect(new Set(exs.map((e) => e.sentence.id)).size).toBe(10);
  });

  it('если заданий меньше, чем count, — отдаёт сколько есть', () => {
    const exs = buildExercises(bank, { ...CHOOSE, count: all.length + 1000 }, seeded());
    expect(exs).toHaveLength(all.length);
  });

  it('в «Выбери форму» 4 варианта, ровно один верный, ответ среди них', () => {
    const exs = buildExercises(bank, { ...CHOOSE, count: 30 }, seeded()) as ChooseFormExercise[];
    for (const e of exs) {
      if (e.pairOptions) {
        // пара: 4 словосочетания, верное ровно одно
        expect(e.pairOptions).toHaveLength(4);
        const right = e.pairOptions.filter((o) => o.noun.correct && o.adj.correct);
        expect(right).toHaveLength(1);
        expect([right[0].adj.form, right[0].noun.form]).toEqual([e.pair!.slot.answer, e.slot.answer]);
        continue;
      }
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
    const exs = buildExercises(bank, { ...CHOOSE, count: 5 }, seeded()) as SentenceExercise[];
    const again = rebuildExercises(exs, seeded(3)) as SentenceExercise[];
    expect(again.map((e) => e.sentence.id).sort()).toEqual(exs.map((e) => e.sentence.id).sort());
  });
});

describe('оценка ответа', () => {
  it('«Выбери форму»: неверный вариант записывает падеж дистрактора', () => {
    // парные задания (прилагательное + существительное) держат варианты в pairOptions — берём одиночное
    const e = (buildExercises(bank, { ...CHOOSE, count: 30 }, seeded()) as ChooseFormExercise[]).find(
      (x) => x.mode === 'choose-form' && !x.pair,
    )!;
    expect(e).toBeDefined();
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

describe('«Повторение»: порядок', () => {
  it('сначала давно не виденные, а не те, у кого срок ближе (только что решённое не идёт первым)', () => {
    const settings = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const], pool: 'due' as const };
    const slots = candidateSlots(all, settings);
    const now = new Date(2026, 10, 15, 12).getTime();
    const DAY = 86_400_000;
    const states = new Map<string, ItemState>();
    slots.forEach(({ sentence, slotIdx }, i) => {
      const fresh = i === 0; // решено только что: срок «завтра» — ближайший из всех
      states.set(itemKey('recognition', sentence.id, slotIdx), {
        status: 'learning',
        due: false,
        streakDays: fresh ? 1 : 2,
        attempts: 1,
        firstTs: fresh ? now : now - DAY,
        lastTs: fresh ? now : now - DAY,
        nextDue: fresh ? now + DAY : now + 2 * DAY,
      });
    });
    const freshItem = `${slots[0].sentence.id}#${slots[0].slotIdx}`;
    // одно предложение — один раз за подход, поэтому считаем предложения, а не слоты
    const sentenceCount = new Set(slots.map(({ sentence }) => sentence.id)).size;
    const exs = buildExercises(bank, { ...settings, count: sentenceCount - 1 }, seeded(), states) as SentenceExercise[];
    expect(exs).toHaveLength(sentenceCount - 1);
    expect(exs.map((e) => `${e.sentence.id}#${e.slotIdx}`)).not.toContain(freshItem);
  });
});

describe('«Умная»: квота новых', () => {
  const settings = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const], pool: 'smart' as const, count: 10 };
  const slots = candidateSlots(all, settings);
  const keyOf = (sl: (typeof slots)[number]) => itemKey('recognition', sl.sentence.id, sl.slotIdx);
  const itemOf = (e: SentenceExercise) => `${e.sentence.id}#${e.slotIdx}`;
  const errorState: ItemState = { status: 'error', due: true, streakDays: 0, attempts: 1, firstTs: 1, lastTs: 1 };

  it('ошибок больше, чем мест, — новым всё равно достаётся квота', () => {
    // ошибки — первые 20 пропусков, остальные новые
    const states = new Map(slots.slice(0, 20).map((sl) => [keyOf(sl), errorState] as const));
    const errItems = new Set(slots.slice(0, 20).map((sl) => `${sl.sentence.id}#${sl.slotIdx}`));
    const exs = buildExercises(bank, settings, seeded(), states) as SentenceExercise[];
    expect(exs).toHaveLength(10);
    expect(exs.filter((e) => !errItems.has(itemOf(e)))).toHaveLength(SMART_NEW_QUOTA);
  });

  it('новых меньше квоты — свободные места отдаются ошибкам', () => {
    // новыми оставляем только 2 пропуска — из разных предложений: одно предложение бывает в подходе один раз
    const fresh = slots.filter(({ sentence }) => sentence.slots.length === 1).slice(0, 2);
    const states = new Map(slots.filter((sl) => !fresh.includes(sl)).map((sl) => [keyOf(sl), errorState] as const));
    const newItems = new Set(fresh.map((sl) => `${sl.sentence.id}#${sl.slotIdx}`));
    const exs = buildExercises(bank, settings, seeded(), states) as SentenceExercise[];
    expect(exs).toHaveLength(10);
    expect(exs.filter((e) => newItems.has(itemOf(e)))).toHaveLength(2);
  });
});
