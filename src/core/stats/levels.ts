// Уровни памяти и их динамика по дням (SPEC §12.6, §11). Ядро не знает, что такое задание:
// модуль сам решает, какие задания считать и как получить их статусы.
import { KNOWN_AFTER_DAYS, startOfDay, type ItemState } from '../srs';
import type { Attempt } from '../types';

/**
 * От «не начато» к «навсегда»; порядок — порядок на шкале.
 * 'error' — не уровень, а счётчик: сколько неверных ответов за день (повторные тоже). Задание,
 * у которого последний ответ неверный, — на уровне «изучается».
 */
export const MEMORY_LEVELS = ['new', 'error', 'learning', 'almost', 'known', 'solid', 'forever'] as const;
export type MemoryLevel = (typeof MEMORY_LEVELS)[number];

/** Пороги уровней в шагах серии (верных ответах в срок, см. computeStates). */
export interface LevelThresholds {
  /** «Выучено» — порог из настроек */
  known: number;
  /** «Закреплено» — интервал дошёл до максимума */
  solid: number;
  /** «Навсегда» — максимальный интервал пережит, всего не меньше FOREVER_DAYS */
  forever: number;
  /** Максимальный интервал, дней (для подписи) */
  maxInterval: number;
}

/** Сколько дней после «Закреплено» задание должно продержаться, чтобы стать «навсегда». */
export const FOREVER_DAYS = 21;

export function levelThresholds(srs: { intervals: number[]; knownAfterDays?: number }): LevelThresholds {
  const known = srs.knownAfterDays ?? KNOWN_AFTER_DAYS;
  const solid = Math.max(known + 1, srs.intervals.length);
  const maxInterval = srs.intervals[srs.intervals.length - 1];
  return { known, solid, forever: solid + Math.max(1, Math.ceil(FOREVER_DAYS / maxInterval)), maxInterval };
}

/** Уровни заданий — всё, кроме счётчика ошибок. */
export type TaskLevel = Exclude<MemoryLevel, 'error'>;

/**
 * Уровень задания по его статусу. Последний ответ неверный — «изучается» (серия обнулилась).
 * «Изучается» с большой серией (например, у чанка с незакрытыми вариантами) — «почти выучено».
 */
export function levelOf(st: ItemState | undefined, th: LevelThresholds): TaskLevel {
  if (!st) return 'new';
  if (st.status === 'error') return 'learning';
  const days = st.streakDays;
  if (st.status !== 'known') return days >= th.known - 1 ? 'almost' : 'learning';
  if (days >= th.forever) return 'forever';
  if (days >= th.solid) return 'solid';
  return 'known';
}

export type LevelCounts = Record<MemoryLevel, number>;
export const zeroCounts = (): LevelCounts => Object.fromEntries(MEMORY_LEVELS.map((l) => [l, 0])) as LevelCounts;

export interface DayLevels {
  /** Начало дня */
  day: number;
  counts: LevelCounts;
}

/** Начало дня, отстоящего от dayStart на n дней (с учётом перехода на летнее время). */
export function shiftDay(dayStart: number, n: number): number {
  const d = new Date(dayStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

/**
 * Динамика: уровни в конце каждого дня. Последний день — сегодня. Начинается с первого дня
 * с ответами, но не раньше, чем `days` дней назад, и не короче `minDays`.
 * countAt(ответы до конца дня, конец дня) — счётчики уровней на этот момент;
 * `error` — сколько неверных ответов из attempts было в этот день (считается здесь).
 */
export function levelHistory(
  attempts: Attempt[],
  countAt: (upto: Attempt[], end: number) => LevelCounts,
  now: number = Date.now(),
  opts: { days?: number; minDays?: number } = {},
): DayLevels[] {
  const { days = 30, minDays = 7 } = opts;
  const sorted = [...attempts].sort((a, b) => a.ts - b.ts);
  const today = startOfDay(now);
  const first = sorted.length ? startOfDay(sorted[0].ts) : today;
  let span = days;
  for (let n = minDays; n < days; n++)
    if (shiftDay(today, -(n - 1)) <= first) {
      span = n;
      break;
    }
  const out: DayLevels[] = [];
  let upto = 0;
  for (let i = span - 1; i >= 0; i--) {
    const day = shiftDay(today, -i);
    const end = shiftDay(day, 1);
    const from = upto;
    while (upto < sorted.length && sorted[upto].ts < end) upto++;
    let errors = 0;
    for (let j = from; j < upto; j++) if (sorted[j].ts >= day && !sorted[j].correct) errors++;
    out.push({ day, counts: { ...countAt(sorted.slice(0, upto), end - 1), error: errors } });
  }
  return out;
}
