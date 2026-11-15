import type { Attempt } from './types';

/**
 * Статусы заданий и интервальное повторение (упрощённое).
 * Ядро не знает, что такое задание: модуль передаёт функцию keyOf(attempt) → ключ задания.
 *
 * new      — ещё не отвечал
 * error    — последний ответ неверный (повторить в первую очередь)
 * learning — верно подряд, но меньше чем в 3 разных дня
 * known    — верно подряд в 3+ разных дня
 * Выученные и изучаемые снова становятся «на повторение» (due), когда подходит срок.
 */
export type ItemStatus = 'new' | 'error' | 'learning' | 'known';

export interface ItemState {
  status: Exclude<ItemStatus, 'new'>;
  /** Пора повторить: ошибка или подошёл срок */
  due: boolean;
  /** В скольких разных днях подряд (без ошибок) отвечал верно */
  streakDays: number;
  attempts: number;
  lastTs: number;
  /** Когда снова показать (начало дня), для верно отвеченных */
  nextDue?: number;
}

/** Интервал до следующего повторения по числу «верных» дней подряд: 1 → 1 день, 2 → 3, 3 → 7, … */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30];
export const KNOWN_AFTER_DAYS = 3;

/**
 * «Умная»: сколько мест в подходе гарантировано новым (если новые есть), чтобы ошибки и повторения
 * их не вытесняли. Не больше половины подхода — в коротком подходе остаётся место ошибкам.
 */
export const SMART_NEW_QUOTA = 5;
export const smartNewQuota = (count: number) => Math.min(SMART_NEW_QUOTA, Math.floor(count / 2));

const DAY = 86_400_000;

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function addDays(dayStart: number, n: number): number {
  const d = new Date(dayStart);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export interface SrsOptions {
  /** Интервалы в днях по числу «верных» дней подряд (по умолчанию INTERVAL_DAYS) */
  intervals?: number[];
  /** Верные ответы, которые серию не рвут, но и «верным днём» не считаются (например, с подсказкой) */
  holds?: (a: Attempt) => boolean;
}

export function computeStates(
  attempts: Attempt[],
  keyOf: (a: Attempt) => string | null,
  now: number = Date.now(),
  opts: SrsOptions = {},
): Map<string, ItemState> {
  const intervals = opts.intervals ?? INTERVAL_DAYS;
  const byKey = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const k = keyOf(a);
    if (!k) continue;
    const list = byKey.get(k);
    if (list) list.push(a);
    else byKey.set(k, [a]);
  }

  const out = new Map<string, ItemState>();
  for (const [key, list] of byKey) {
    list.sort((x, y) => x.ts - y.ts);
    const last = list[list.length - 1];
    if (!last.correct) {
      out.set(key, { status: 'error', due: true, streakDays: 0, attempts: list.length, lastTs: last.ts });
      continue;
    }
    // верные ответы подряд в конце истории
    const days = new Set<number>();
    for (let i = list.length - 1; i >= 0 && list[i].correct; i--)
      if (!opts.holds?.(list[i])) days.add(startOfDay(list[i].ts));
    const streakDays = days.size;
    // только «удержанные» ответы (например, все с подсказкой) — срок уже подошёл
    const nextDue = streakDays
      ? addDays(startOfDay(last.ts), intervals[Math.min(streakDays, intervals.length) - 1])
      : startOfDay(last.ts);
    out.set(key, {
      status: streakDays >= KNOWN_AFTER_DAYS ? 'known' : 'learning',
      due: now >= nextDue,
      streakDays,
      attempts: list.length,
      lastTs: last.ts,
      nextDue,
    });
  }
  return out;
}

/** Группа для подбора: новые, ошибки, на повторение, остальные (верно, срок не подошёл). */
export type Pool = 'new' | 'errors' | 'due' | 'rest';

export function poolOf(state: ItemState | undefined): Pool {
  if (!state) return 'new';
  if (state.status === 'error') return 'errors';
  if (state.due) return 'due';
  return 'rest';
}

export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
