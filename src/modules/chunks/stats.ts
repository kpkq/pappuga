// Расчёты для вкладки «Чанки» на странице статистики (SPEC §12.6). Всё — из Attempt[].
import { tagValues } from '../../core/stats/aggregate';
import { KNOWN_AFTER_DAYS, startOfDay } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { normalize } from './check';
import { chunkStates, itemKey, type ChunkSrs, type StateMap } from './progress';
import { SELF_ACCEPTED } from './tags';
import type { Chunk } from './types';

const isChunk = (a: Attempt) => a.module === 'chunks';

export interface ProblemChunk {
  chunkId: string;
  total: number;
  errors: number;
  accuracy: number;
  /** Последний неверный ответ (что ввёл / выбрал) */
  lastWrong?: string;
}

/**
 * «Проблемные чанки»: больше всего ошибок, при равенстве — хуже точность.
 * Нужно не меньше minAttempts ответов и хотя бы одна ошибка; отмеченные «Уже знаю» пропускаем.
 */
export function problemChunks(
  attempts: Attempt[],
  opts: { minAttempts?: number; limit?: number; known?: ReadonlySet<string> } = {},
): ProblemChunk[] {
  const { minAttempts = 3, limit = 10, known = new Set() } = opts;
  const byId = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (!isChunk(a) || known.has(a.itemId)) continue;
    const list = byId.get(a.itemId);
    if (list) list.push(a);
    else byId.set(a.itemId, [a]);
  }
  const out: ProblemChunk[] = [];
  for (const [chunkId, list] of byId) {
    const errors = list.filter((a) => !a.correct).length;
    if (list.length < minAttempts || errors === 0) continue;
    const wrong = list.filter((a) => !a.correct).sort((x, y) => y.ts - x.ts)[0];
    out.push({ chunkId, total: list.length, errors, accuracy: 1 - errors / list.length, lastWrong: wrong?.given });
  }
  return out.sort((a, b) => b.errors - a.errors || a.accuracy - b.accuracy).slice(0, limit);
}

/**
 * Типы ошибок (тег error-kind:*), по убыванию. Засчитанные вручную тоже учитываются —
 * их тип ошибки сохраняется, так видно, сколько было опечаток.
 */
export function errorKindCounts(attempts: Attempt[]): { kind: string; count: number }[] {
  const m = new Map<string, number>();
  for (const a of attempts) {
    if (!isChunk(a)) continue;
    for (const k of tagValues(a.tags, 'error-kind')) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);
}

export interface MyVariant {
  chunkId: string;
  /** Эталон, с которым сравнивали */
  expected: string;
  /** Что ввёл пользователь */
  given: string;
  count: number;
  lastTs: number;
}

/**
 * «Мои варианты»: ответы, засчитанные вручную, — кандидаты в accept.
 * Одинаковые (без учёта регистра и пунктуации) склеиваются, свежие — сверху.
 */
export function myVariants(attempts: Attempt[]): MyVariant[] {
  const m = new Map<string, MyVariant>();
  for (const a of attempts) {
    if (!isChunk(a) || !a.tags.includes(SELF_ACCEPTED)) continue;
    const key = `${a.itemId}|${normalize(a.given)}`;
    const v = m.get(key);
    if (v) {
      v.count++;
      if (a.ts > v.lastTs) Object.assign(v, { lastTs: a.ts, given: a.given, expected: a.expected });
    } else m.set(key, { chunkId: a.itemId, expected: a.expected, given: a.given, count: 1, lastTs: a.ts });
  }
  return [...m.values()].sort((a, b) => b.lastTs - a.lastTs);
}

export const selfAcceptedShare = (attempts: Attempt[]) => {
  const list = attempts.filter(isChunk);
  const n = list.filter((a) => a.tags.includes(SELF_ACCEPTED)).length;
  return { count: n, share: list.length ? n / list.length : 0 };
};

// ── Уровни памяти и динамика (SPEC §12.6) ──────────────────────────────────

/** От «не начато» к «навсегда»; порядок — порядок на шкале. */
export const MEMORY_LEVELS = ['new', 'error', 'learning', 'almost', 'known', 'solid', 'forever'] as const;
export type MemoryLevel = (typeof MEMORY_LEVELS)[number];

/** Пороги уровней в «верных» днях подряд. */
export interface LevelThresholds {
  /** «Выучено» — порог из настроек */
  known: number;
  /** «Закреплено» — интервал дошёл до максимума */
  solid: number;
  /** «Навсегда» — максимальный интервал пережит трижды */
  forever: number;
  /** Максимальный интервал, дней (для подписи) */
  maxInterval: number;
}

export function levelThresholds(srs: ChunkSrs): LevelThresholds {
  const known = srs.knownAfterDays ?? KNOWN_AFTER_DAYS;
  const solid = Math.max(known + 1, srs.intervals.length);
  return { known, solid, forever: solid + 3, maxInterval: srs.intervals[srs.intervals.length - 1] };
}

/** Уровень одной фразы. known — отметки «Уже знаю» (сразу «навсегда»). */
export function memoryLevel(
  chunkId: string,
  states: StateMap,
  th: LevelThresholds,
  known: ReadonlySet<string> = new Set(),
): MemoryLevel {
  if (known.has(chunkId)) return 'forever';
  const st = states.get(itemKey('input', chunkId));
  if (!st) return 'new';
  if (st.status === 'error') return 'error';
  const days = st.streakDays;
  // «изучается» с большой серией бывает у чанков с незакрытыми вариантами — им тоже «почти»
  if (st.status !== 'known') return days >= th.known - 1 ? 'almost' : 'learning';
  if (days >= th.forever) return 'forever';
  if (days >= th.solid) return 'solid';
  return 'known';
}

export type LevelCounts = Record<MemoryLevel, number>;
const zeroCounts = (): LevelCounts =>
  Object.fromEntries(MEMORY_LEVELS.map((l) => [l, 0])) as LevelCounts;

/** Фразы по уровням: уровень → id. Внутри уровня — ближайший срок повторения первым. */
export function memoryLevels(
  chunkIds: string[],
  states: StateMap,
  th: LevelThresholds,
  known: ReadonlySet<string> = new Set(),
): Record<MemoryLevel, string[]> {
  const out = Object.fromEntries(MEMORY_LEVELS.map((l) => [l, [] as string[]])) as Record<MemoryLevel, string[]>;
  for (const id of chunkIds) out[memoryLevel(id, states, th, known)].push(id);
  const due = (id: string) => states.get(itemKey('input', id))?.nextDue ?? Infinity;
  for (const l of MEMORY_LEVELS) if (l !== 'new') out[l].sort((a, b) => due(a) - due(b));
  return out;
}

export interface DayLevels {
  /** Начало дня */
  day: number;
  counts: LevelCounts;
}

/** Начало дня, отстоящего от dayStart на n дней (с учётом перехода на летнее время). */
function shiftDay(dayStart: number, n: number): number {
  const d = new Date(dayStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

/**
 * Динамика: сколько фраз было на каждом уровне в конце каждого дня. Последний день — сегодня.
 * Начинается с первого дня с ответами, но не раньше, чем `days` дней назад, и не короче `minDays`.
 * Отметки «Уже знаю» не учитываются — у них нет даты.
 */
export function memoryHistory(
  attempts: Attempt[],
  chunkList: Pick<Chunk, 'id' | 'variants'>[],
  srs: ChunkSrs,
  now: number = Date.now(),
  opts: { days?: number; minDays?: number } = {},
): DayLevels[] {
  const { days = 30, minDays = 7 } = opts;
  const own = attempts.filter(isChunk).sort((a, b) => a.ts - b.ts);
  const today = startOfDay(now);
  const first = own.length ? startOfDay(own[0].ts) : today;
  let span = days;
  for (let n = minDays; n < days; n++)
    if (shiftDay(today, -(n - 1)) <= first) {
      span = n;
      break;
    }
  const th = levelThresholds(srs);
  const ids = chunkList.map((c) => c.id);
  const out: DayLevels[] = [];
  let upto = 0;
  for (let i = span - 1; i >= 0; i--) {
    const day = shiftDay(today, -i);
    const end = shiftDay(day, 1);
    while (upto < own.length && own[upto].ts < end) upto++;
    const states = chunkStates(own.slice(0, upto), end - 1, srs, chunkList);
    const counts = zeroCounts();
    for (const id of ids) counts[memoryLevel(id, states, th)]++;
    out.push({ day, counts });
  }
  return out;
}
