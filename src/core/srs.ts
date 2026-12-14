import type { Attempt } from './types';

/**
 * Статусы заданий и интервальное повторение (упрощённое).
 * Ядро не знает, что такое задание: модуль передаёт функцию keyOf(attempt) → ключ задания.
 *
 * new      — ещё не отвечал
 * error    — последний ответ неверный (повторить в первую очередь)
 * learning — после последней ошибки засчитано меньше knownAfterDays «шагов»
 * known    — засчитано knownAfterDays+ шагов
 * Шаг (streakDays) — день с верным ответом **в срок**: первый верный ответ (после ошибки или впервые),
 * дальше — верный ответ не раньше nextDue. Досрочный верный ответ (до срока, в том числе повторный
 * в тот же день) шаг не засчитывает и срок не сдвигает; ошибка сбрасывает серию в ноль (SPEC §8).
 * Выученные и изучаемые снова становятся «на повторение» (due), когда подходит срок.
 */
export type ItemStatus = 'new' | 'error' | 'learning' | 'known';

export interface ItemState {
  status: Exclude<ItemStatus, 'new'>;
  /** Пора повторить: ошибка или подошёл срок */
  due: boolean;
  /** Сколько шагов засчитано после последней ошибки: дней с верным ответом в срок (см. выше) */
  streakDays: number;
  attempts: number;
  /** Первая попытка (для лимита новых в день) */
  firstTs: number;
  lastTs: number;
  /** Когда снова показать (начало дня), для верно отвеченных */
  nextDue?: number;
  /** Последний неверный ответ (даже если потом исправлен) */
  lastErrorTs?: number;
}

/** Интервал до следующего повторения по числу засчитанных шагов: 1 → 1 день, 2 → 3, 3 → 7, … */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30];
export const KNOWN_AFTER_DAYS = 3;

/**
 * «Умная»: сколько мест в подходе гарантировано новым (если новые есть), чтобы ошибки и повторения
 * их не вытесняли. Не больше половины подхода — в коротком подходе остаётся место ошибкам.
 */
export const SMART_NEW_QUOTA = 5;
export const smartNewQuota = (count: number, quota: number = SMART_NEW_QUOTA) =>
  Math.max(0, Math.min(quota, Math.floor(count / 2)));

/**
 * Параметры подбора «Умной» из настроек (SPEC §10, этап 13).
 * newLeft — сколько новых ещё можно сегодня (Infinity — без лимита); ограничивает и квоту, и добор новыми.
 */
export interface SmartOptions {
  newQuota: number;
  newLeft: number;
}
export const DEFAULT_SMART: SmartOptions = { newQuota: SMART_NEW_QUOTA, newLeft: Infinity };

/** Сколько заданий впервые встретилось сегодня. group — свести несколько ключей к одному заданию. */
export function introducedToday(
  states: Map<string, ItemState>,
  now: number = Date.now(),
  group: (key: string) => string = (k) => k,
): number {
  const today = startOfDay(now);
  const first = new Map<string, number>();
  for (const [k, st] of states) {
    const g = group(k);
    first.set(g, Math.min(first.get(g) ?? Infinity, st.firstTs));
  }
  let n = 0;
  for (const ts of first.values()) if (ts >= today) n++;
  return n;
}

/** Сколько новых ещё можно сегодня: perDay 0 — без лимита. */
export const newLeftToday = (perDay: number, introduced: number) =>
  perDay > 0 ? Math.max(0, perDay - introduced) : Infinity;

const DAY = 86_400_000;

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function addDays(dayStart: number, n: number): number {
  const d = new Date(dayStart);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export interface SrsOptions {
  /** Интервалы в днях по числу засчитанных шагов (по умолчанию INTERVAL_DAYS) */
  intervals?: number[];
  /** Верные ответы, которые серию не рвут, но и «верным днём» не считаются (например, с подсказкой) */
  holds?: (a: Attempt) => boolean;
  /** Сколько шагов (верных ответов в срок) нужно для «выучено» (по умолчанию KNOWN_AFTER_DAYS) */
  knownAfterDays?: number;
}

export function computeStates(
  attempts: Attempt[],
  keyOf: (a: Attempt) => string | null,
  now: number = Date.now(),
  opts: SrsOptions = {},
): Map<string, ItemState> {
  const intervals = opts.intervals ?? INTERVAL_DAYS;
  const knownAfter = opts.knownAfterDays ?? KNOWN_AFTER_DAYS;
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
    let lastErrorTs: number | undefined;
    for (let i = list.length - 1; i >= 0; i--)
      if (!list[i].correct) {
        lastErrorTs = list[i].ts;
        break;
      }
    const err = lastErrorTs === undefined ? {} : { lastErrorTs };
    if (!last.correct) {
      out.set(key, {
        status: 'error',
        due: true,
        streakDays: 0,
        attempts: list.length,
        firstTs: list[0].ts,
        lastTs: last.ts,
        ...err,
      });
      continue;
    }
    // верные ответы после последней ошибки: шаг — только в срок (досрочный ответ не засчитывается)
    let from = list.length;
    while (from > 0 && list[from - 1].correct) from--;
    let streakDays = 0;
    let nextDue: number | undefined;
    for (let i = from; i < list.length; i++) {
      if (opts.holds?.(list[i])) continue;
      const day = startOfDay(list[i].ts);
      if (nextDue !== undefined && day < nextDue) continue; // досрочно
      streakDays++;
      nextDue = addDays(day, intervals[Math.min(streakDays, intervals.length) - 1]);
    }
    // только «удержанные» ответы (например, все с подсказкой) — срок уже подошёл
    if (nextDue === undefined) nextDue = startOfDay(last.ts);
    out.set(key, {
      status: streakDays >= knownAfter ? 'known' : 'learning',
      due: now >= nextDue,
      streakDays,
      attempts: list.length,
      firstTs: list[0].ts,
      lastTs: last.ts,
      nextDue,
      ...err,
    });
  }
  return out;
}

/**
 * Группа «Ошибки» в настройке подхода и в полосках прогресса (SPEC §8): задания, где ошибался
 * за последние RECENT_ERROR_DAYS дней (1 — только сегодня), даже если потом ответил верно,
 * и где последний ответ неверный (как бы давно это ни было). «Умная» берёт первыми только вторые.
 */
export const RECENT_ERROR_DAYS = 1;
export function hadRecentError(
  st: ItemState | undefined,
  now: number = Date.now(),
  days: number = RECENT_ERROR_DAYS,
): boolean {
  if (!st) return false;
  if (st.status === 'error') return true;
  return st.lastErrorTs !== undefined && st.lastErrorTs >= addDays(startOfDay(now), -(days - 1));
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
