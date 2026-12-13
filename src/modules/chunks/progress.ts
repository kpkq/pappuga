import { computeStates, erredToday, hadRecentError, type ItemState } from '../../core/srs';
import type { Attempt } from '../../core/types';
import type { Chunk, ChunkMode, Skill } from './types';

/**
 * Лестница ступеней (SPEC §12.3): пропуск → продукция. Узнавание закрывает разминка-сопоставление.
 * Ступень чанка не хранится: верно → следующая, ошибка → на одну ниже (не ниже первой).
 */
export const LADDER: ChunkMode[] = ['cloze', 'produce'];

/** Ступени, которые больше не выдаются: их старые попытки в статусах не участвуют. */
const RETIRED_MODES = new Set(['recognize', 'build']);

export const skillOfMode = (_mode: string): Skill => 'input';
export const itemKey = (skill: Skill, chunkId: string) => `${skill}|${chunkId}`;

/** Ключ задания для computeStates: навык | id чанка. Чужие модули и убранные ступени — мимо. */
export const attemptKey = (a: Attempt): string | null =>
  a.module === 'chunks' && !RETIRED_MODES.has(a.mode) ? itemKey(skillOfMode(a.mode), a.itemId) : null;

/** Верный ответ с подсказкой-лампочкой (тег hinted) ступень не поднимает. */
/** Интервалы повторения чанков (SPEC §12.3): дальше недели не растут. */
export const CHUNK_INTERVAL_DAYS = [1, 2, 3, 5, 7];

/** Интервалы и порог «выучено» — из настроек (prefs.ts → chunkSrs). */
export interface ChunkSrs {
  intervals: number[];
  knownAfterDays?: number;
}

/** Ответы «Продукции» по вариантам одного чанка (0 — основная фраза). */
export interface VariantStats {
  /** Вариант закрыт: последний ответ на него верный и без подсказки */
  closed: Map<number, boolean>;
  /** Сколько раз ошибался на варианте за всё время */
  errors: Map<number, number>;
  /** Какой вариант спрашивали последним */
  lastAsked: number;
}

/** id чанка → ответы по вариантам (SPEC §12.2, «Варианты чанка»). */
export type VariantResults = Map<string, VariantStats>;

export function variantResults(attempts: Attempt[]): VariantResults {
  const out: VariantResults = new Map();
  const sorted = attempts.filter((a) => a.module === 'chunks' && a.mode === 'produce').sort((x, y) => x.ts - y.ts);
  for (const a of sorted) {
    const tag = a.tags.find((t) => t.startsWith('variant:'));
    const n = tag ? Number(tag.slice('variant:'.length)) || 0 : 0;
    let st = out.get(a.itemId);
    if (!st) out.set(a.itemId, (st = { closed: new Map(), errors: new Map(), lastAsked: n }));
    st.closed.set(n, a.correct && !a.tags.includes('hinted'));
    if (!a.correct) st.errors.set(n, (st.errors.get(n) ?? 0) + 1);
    st.lastAsked = n;
  }
  return out;
}

const variantNumbers = (chunk: Pick<Chunk, 'variants'>) =>
  Array.from({ length: (chunk.variants?.length ?? 0) + 1 }, (_, n) => n);

/** Незакрытые варианты чанка (0 — основная фраза); без вариантов — пусто. */
export function openVariants(chunk: Pick<Chunk, 'id' | 'variants'>, results: VariantResults): number[] {
  if (!chunk.variants?.length) return [];
  const st = results.get(chunk.id);
  return variantNumbers(chunk).filter((n) => st?.closed.get(n) !== true);
}

/** Круг вариантов по числу ошибок: больше ошибок — раньше, поровну — по порядку в чанке. */
export function variantCycle(chunk: Pick<Chunk, 'id' | 'variants'>, results: VariantResults): number[] {
  const errors = results.get(chunk.id)?.errors;
  return variantNumbers(chunk).sort((a, b) => (errors?.get(b) ?? 0) - (errors?.get(a) ?? 0) || a - b);
}

/**
 * Из каких вариантов выбирать в «Продукции»: незакрытые; закрыты все — следующий по кругу ошибок
 * после последнего спрошенного. Без вариантов — пусто.
 */
export function variantChoices(chunk: Pick<Chunk, 'id' | 'variants'>, results: VariantResults): number[] {
  if (!chunk.variants?.length) return [];
  const open = openVariants(chunk, results);
  if (open.length) return open;
  const cycle = variantCycle(chunk, results);
  const i = cycle.indexOf(results.get(chunk.id)?.lastAsked ?? -1);
  return [cycle[(i + 1) % cycle.length]];
}

/**
 * Статусы чанков: свои интервалы; ответ с подсказкой интервал не продвигает.
 * chunks — для чанков с вариантами «выучено» только когда закрыты все варианты, иначе «изучается».
 */
export function chunkStates(
  attempts: Attempt[],
  now: number = Date.now(),
  srs: ChunkSrs = { intervals: CHUNK_INTERVAL_DAYS },
  chunks: Pick<Chunk, 'id' | 'variants'>[] = [],
): Map<string, ItemState> {
  const states = computeStates(attempts, attemptKey, now, {
    ...srs,
    holds: (a) => a.tags.includes('hinted'),
  });
  const withVariants = chunks.filter((c) => c.variants?.length);
  if (!withVariants.length) return states;
  const results = variantResults(attempts);
  for (const c of withVariants) {
    const key = itemKey('input', c.id);
    const st = states.get(key);
    if (st?.status === 'known' && openVariants(c, results).length) states.set(key, { ...st, status: 'learning' });
  }
  return states;
}

/** dropOnError — ошибка опускает ступень (настройка, по умолчанию да). */
export function nextStage(
  last?: Pick<Attempt, 'mode' | 'correct'> & { tags?: string[] },
  dropOnError = true,
): ChunkMode {
  if (!last) return LADDER[0];
  const i = LADDER.indexOf(last.mode as ChunkMode);
  if (i < 0) return LADDER[0];
  if (!last.correct) return LADDER[dropOnError ? Math.max(i - 1, 0) : i];
  return LADDER[last.tags?.includes('hinted') ? i : Math.min(i + 1, LADDER.length - 1)];
}

/** Последняя попытка по каждому чанку. */
export function lastAttempts(attempts: Attempt[]): Map<string, Attempt> {
  const out = new Map<string, Attempt>();
  for (const a of attempts) {
    if (a.module !== 'chunks') continue;
    const prev = out.get(a.itemId);
    if (!prev || a.ts >= prev.ts) out.set(a.itemId, a);
  }
  return out;
}

export type StateMap = Map<string, ItemState>;
export type ChunkStatus = 'new' | 'error' | 'learning' | 'known';
const NO_MARKS: ReadonlySet<string> = new Set();

/**
 * Статус чанка по навыку «ввод»:
 * new — не отвечал; error — самый свежий ответ неверный; known — выучен; иначе learning.
 */
export function chunkState(
  chunkId: string,
  states: StateMap,
  known: ReadonlySet<string> = NO_MARKS,
): { status: ChunkStatus; due: boolean; nextDue: number; lastTs: number } {
  // «Уже знаю» — выучено вручную, на повторение не выходит
  if (known.has(chunkId)) return { status: 'known', due: false, nextDue: Infinity, lastTs: 0 };
  const inp = states.get(itemKey('input', chunkId));
  if (!inp) return { status: 'new', due: false, nextDue: 0, lastTs: 0 };
  const lastTs = inp.lastTs;
  if (inp.status === 'error') return { status: 'error', due: true, nextDue: 0, lastTs };
  return {
    status: inp.status === 'known' ? 'known' : 'learning',
    due: inp.due,
    nextDue: inp.nextDue !== undefined && Number.isFinite(inp.nextDue) ? inp.nextDue : 0,
    lastTs,
  };
}

export interface ProgressCounts {
  total: number;
  new: number;
  learning: number;
  known: number;
  errors: number;
  due: number;
  /** Из «ошибок» — с ошибкой сегодня */
  errorsToday: number;
}

/** Полоска прогресса: «ошибки» — недавние ошибки, даже исправленные (SPEC §8). */
export function progressCounts(
  chunkIds: string[],
  states: StateMap,
  known: ReadonlySet<string> = NO_MARKS,
  now: number = Date.now(),
): ProgressCounts {
  const c: ProgressCounts = { total: 0, new: 0, learning: 0, known: 0, errors: 0, due: 0, errorsToday: 0 };
  for (const id of chunkIds) {
    const st = chunkState(id, states, known);
    const raw = states.get(itemKey('input', id));
    c.total++;
    if (st.status === 'new') c.new++;
    else if (st.status === 'error' || (!known.has(id) && hadRecentError(raw, now))) {
      c.errors++;
      if (erredToday(raw, now)) c.errorsToday++;
    }
    else {
      if (st.status === 'known') c.known++;
      else c.learning++;
      if (st.due) c.due++;
    }
  }
  return c;
}
