import { describe, expect, it } from 'vitest';
import type { ItemState } from '../../core/srs';
import { ALL_MODES, buildExercises, candidateSlots, DEFAULT_SETTINGS, fallbackMode, splitModes, type SentenceExercise } from './exercises';
import { casesSmart, DEFAULT_CASES_PREFS } from './prefs';
import { itemKey } from './progress';
import { bankForTest } from './testData';

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const bank = bankForTest();

describe('«Умная»: настройки (этап 13)', () => {
  const settings = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const], pool: 'smart' as const, count: 10 };
  const slots = candidateSlots(bank.sentences, settings);
  const errorState: ItemState = { status: 'error', due: true, streakDays: 0, attempts: 1, firstTs: 1, lastTs: 1 };
  const states = new Map(
    slots.slice(0, 20).map((sl) => [itemKey('recognition', sl.sentence.id, sl.slotIdx), errorState] as const),
  );
  const errItems = new Set(slots.slice(0, 20).map((sl) => `${sl.sentence.id}#${sl.slotIdx}`));
  const newCount = (smart: { newQuota: number; newLeft: number }) =>
    (buildExercises(bank, settings, seeded(), states, smart) as SentenceExercise[]).filter(
      (e) => !errItems.has(`${e.sentence.id}#${e.slotIdx}`),
    ).length;

  it('квота из настроек', () => {
    expect(newCount({ newQuota: 3, newLeft: Infinity })).toBe(3);
    expect(newCount({ newQuota: 0, newLeft: Infinity })).toBe(0);
  });

  it('лимит новых в день ограничивает квоту', () => {
    expect(newCount({ newQuota: 5, newLeft: 2 })).toBe(2);
  });

  it('лимит в день: задание — слот, оба навыка считаются за одно', () => {
    const now = new Date(2026, 10, 15, 12).getTime();
    const st: ItemState = { status: 'learning', due: false, streakDays: 1, attempts: 1, firstTs: now, lastTs: now };
    const today = new Map([
      [itemKey('recognition', 's1', 0), st],
      [itemKey('production', 's1', 0), st],
      [itemKey('recognition', 's2', 1), st],
    ]);
    expect(casesSmart(today, { ...DEFAULT_CASES_PREFS, newPerDay: 5 }, now).newLeft).toBe(3);
    expect(casesSmart(today, DEFAULT_CASES_PREFS, now).newLeft).toBe(Infinity);
  });
});

describe('основные и дополнительные режимы', () => {
  it('«Выбери форму», «Найди ошибку» и «Просклоняй» — дополнительные', () => {
    expect(splitModes(ALL_MODES)).toEqual({
      main: ['choose-case', 'type-form', 'pronouns'],
      extra: ['choose-form', 'find-error', 'decline'],
    });
  });
  it('режим по умолчанию — основной', () => {
    expect(splitModes(ALL_MODES).main).toContain(DEFAULT_SETTINGS.modes[0]);
  });
  it('все основные скрыты в настройках — дополнительные показаны открыто', () => {
    expect(splitModes(['find-error', 'decline'])).toEqual({ main: ['find-error', 'decline'], extra: [] });
    expect(fallbackMode(['find-error', 'decline'])).toBe('find-error');
  });
});
