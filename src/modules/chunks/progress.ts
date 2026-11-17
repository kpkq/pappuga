import { computeStates, type ItemState } from '../../core/srs';
import type { Attempt } from '../../core/types';
import type { ChunkMode, Skill } from './types';

/**
 * Лестница ступеней (SPEC §12.3). «Сборка» (build) встанет между recognize и cloze на этапе 12.
 * Ступень чанка не хранится: верно → следующая, ошибка → на одну ниже (не ниже первой).
 */
export const LADDER: ChunkMode[] = ['recognize', 'cloze', 'produce'];

export const skillOfMode = (mode: string): Skill => (mode === 'recognize' || mode === 'build' ? 'choice' : 'input');
export const itemKey = (skill: Skill, chunkId: string) => `${skill}|${chunkId}`;

/** Ключ задания для computeStates: навык | id чанка. Чужие модули — мимо. */
export const attemptKey = (a: Attempt): string | null =>
  a.module === 'chunks' ? itemKey(skillOfMode(a.mode), a.itemId) : null;

/** Верный ответ с подсказкой-лампочкой (тег hinted) ступень не поднимает. */
/** Интервалы повторения чанков (SPEC §12.3): дальше недели не растут. */
export const CHUNK_INTERVAL_DAYS = [1, 2, 3, 5, 7];

/** Интервалы и порог «выучено» — из настроек (prefs.ts → chunkSrs). */
export interface ChunkSrs {
  intervals: number[];
  knownAfterDays?: number;
}

/** Статусы чанков: свои интервалы; ответ с подсказкой интервал не продвигает. */
export const chunkStates = (
  attempts: Attempt[],
  now: number = Date.now(),
  srs: ChunkSrs = { intervals: CHUNK_INTERVAL_DAYS },
) =>
  computeStates(attempts, attemptKey, now, {
    ...srs,
    holds: (a) => a.tags.includes('hinted'),
  });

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
 * Общий статус чанка по двум навыкам:
 * new — не отвечал; error — самый свежий ответ неверный; known — «ввод» выучен; иначе learning.
 */
export function chunkState(
  chunkId: string,
  states: StateMap,
  known: ReadonlySet<string> = NO_MARKS,
): { status: ChunkStatus; due: boolean; nextDue: number; lastTs: number } {
  // «Уже знаю» — выучено вручную, на повторение не выходит
  if (known.has(chunkId)) return { status: 'known', due: false, nextDue: Infinity, lastTs: 0 };
  const ch = states.get(itemKey('choice', chunkId));
  const inp = states.get(itemKey('input', chunkId));
  if (!ch && !inp) return { status: 'new', due: false, nextDue: 0, lastTs: 0 };
  const latest = !ch ? inp! : !inp ? ch : ch.lastTs >= inp.lastTs ? ch : inp;
  const nextDue = Math.min(ch?.nextDue ?? Infinity, inp?.nextDue ?? Infinity);
  const lastTs = latest.lastTs;
  if (latest.status === 'error') return { status: 'error', due: true, nextDue: 0, lastTs };
  return {
    status: inp?.status === 'known' ? 'known' : 'learning',
    due: !!(ch?.due || inp?.due),
    nextDue: Number.isFinite(nextDue) ? nextDue : 0,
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
}

export function progressCounts(
  chunkIds: string[],
  states: StateMap,
  known: ReadonlySet<string> = NO_MARKS,
): ProgressCounts {
  const c: ProgressCounts = { total: 0, new: 0, learning: 0, known: 0, errors: 0, due: 0 };
  for (const id of chunkIds) {
    const st = chunkState(id, states, known);
    c.total++;
    if (st.status === 'new') c.new++;
    else if (st.status === 'error') c.errors++;
    else {
      if (st.status === 'known') c.known++;
      else c.learning++;
      if (st.due) c.due++;
    }
  }
  return c;
}
