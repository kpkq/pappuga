// «Трудные слова» (SPEC §8): слова, в которых ты ошибаешься сейчас, а не когда-то. Общее для модулей:
// ядро знает только ключ слова (лемма, фраза…), его даёт модуль.
import { shuffle, type Rng } from './random';
import { addDays, startOfDay, type ItemState } from './srs';
import type { Attempt } from './types';

/** Сколько последних ответов на слово смотреть для порядка: больше ошибок в них — раньше. */
export const HARD_WINDOW = 5;
/** Слово перестаёт быть трудным, когда после последней ошибки на него верно ответили в столько разных дней. */
export const HARD_EXIT_DAYS = 3;
/** Сколько дней после выхода из трудных слово считается «недавно трудным» (чаще в «Умной»). */
export const RECOVERED_DAYS = 14;
/** Сколько мест в подходе «Умной» могут занять недавно трудные слова. */
export const RECOVERED_SLOTS = 2;

export interface HardWord {
  /** Ключ слова (лемма у падежей и глаголов, id фразы у чанков) */
  key: string;
  /** Неверных среди последних HARD_WINDOW ответов */
  errors: number;
  /** Сколько ответов в окне (меньше HARD_WINDOW, если слово встречалось реже) */
  recent: number;
  /** Ответов и ошибок за всё время — для справки */
  total: number;
  totalErrors: number;
  lastErrorTs: number;
  /** В скольких разных днях после последней ошибки ответил верно (выход — HARD_EXIT_DAYS) */
  cleanDays: number;
  /** Сегодня уже ответил верно после последней ошибки: день засчитан, до завтра — в конец очереди */
  doneToday: boolean;
}

export interface WordProgress {
  /** Трудные слова, по порядку подбора (hardCompare) */
  hard: HardWord[];
  /** Недавно вышедшие из трудных: ключ → когда вышло (не раньше RECOVERED_DAYS дней назад) */
  recovered: Map<string, number>;
}

/**
 * Порядок трудных: сначала те, что сегодня ещё не засчитаны; потом больше ошибок в последних ответах;
 * потом меньше засчитанных дней; потом ошибка свежее.
 */
export const hardCompare = (a: HardWord, b: HardWord): number =>
  Number(a.doneToday) - Number(b.doneToday) ||
  b.errors - a.errors ||
  a.cleanDays - b.cleanDays ||
  b.lastErrorTs - a.lastErrorTs;

/**
 * Трудные и недавно трудные слова. keyOf — ключ слова ответа (или undefined — ответ не про слово);
 * ответы чужих модулей модуль отфильтровывает сам.
 */
export function wordProgress(
  attempts: Attempt[],
  keyOf: (a: Attempt) => string | undefined,
  now: number = Date.now(),
): WordProgress {
  const byKey = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const key = keyOf(a);
    if (!key) continue;
    const list = byKey.get(key);
    if (list) list.push(a);
    else byKey.set(key, [a]);
  }
  const today = startOfDay(now);
  const since = addDays(today, -RECOVERED_DAYS);
  const hard: HardWord[] = [];
  const recovered = new Map<string, number>();
  for (const [key, list] of byKey) {
    list.sort((x, y) => x.ts - y.ts);
    let last = -1;
    for (let i = list.length - 1; i >= 0; i--)
      if (!list[i].correct) {
        last = i;
        break;
      }
    if (last < 0) continue; // ни одной ошибки
    // разные дни с верным ответом после последней ошибки; на третьем — выход
    const days = new Set<number>();
    let exitTs: number | undefined;
    for (let i = last + 1; i < list.length; i++) {
      if (!list[i].correct) continue;
      days.add(startOfDay(list[i].ts));
      if (days.size === HARD_EXIT_DAYS) {
        exitTs = list[i].ts;
        break;
      }
    }
    if (exitTs !== undefined) {
      if (exitTs >= since) recovered.set(key, exitTs);
      continue;
    }
    const window = list.slice(-HARD_WINDOW);
    hard.push({
      key,
      errors: window.filter((a) => !a.correct).length,
      recent: window.length,
      total: list.length,
      totalErrors: list.filter((a) => !a.correct).length,
      lastErrorTs: list[last].ts,
      cleanDays: days.size,
      doneToday: days.has(today),
    });
  }
  return { hard: hard.sort(hardCompare), recovered };
}

/** Ключ → трудное слово: для подбора заданий. */
export type HardMap = ReadonlyMap<string, HardWord>;
export const hardMap = (words: HardWord[]): HardMap => new Map(words.map((w) => [w.key, w]));

/**
 * Подход «Трудные слова»: задания с трудными словами (keysOf — слова задания; у пары — оба).
 * Задание относится к самому трудному своему слову. Слова — по hardCompare (равные — случайно),
 * задания разных слов по кругу — чтобы одно слово с 20 предложениями не заняло весь подход.
 * Засчитанные сегодня слова — только после всех остальных. Внутри слова — по prio (меньше — раньше;
 * обычно taskPriority: сначала задания, где была ошибка), равные — случайно.
 */
export function hardOrder<T>(
  items: T[],
  keysOf: (t: T) => string[],
  hard: HardMap,
  rng: Rng,
  prio: (t: T) => number = () => 0,
): T[] {
  const byWord = new Map<string, T[]>();
  const ranked = shuffle(items, rng)
    .map((it) => ({ it, p: prio(it) }))
    .sort((a, b) => a.p - b.p)
    .map((x) => x.it);
  for (const it of ranked) {
    const words = keysOf(it)
      .map((k) => hard.get(k))
      .filter((w): w is HardWord => !!w);
    if (!words.length) continue;
    const word = words.reduce((a, b) => (hardCompare(b, a) < 0 ? b : a)).key;
    const list = byWord.get(word);
    if (list) list.push(it);
    else byWord.set(word, [it]);
  }
  const words = shuffle([...byWord.keys()], rng).sort((a, b) => hardCompare(hard.get(a)!, hard.get(b)!));
  const roundRobin = (ws: string[]) => {
    const out: T[] = [];
    for (let round = 0; ; round++) {
      let added = false;
      for (const w of ws) {
        const it = byWord.get(w)![round];
        if (it !== undefined) {
          out.push(it);
          added = true;
        }
      }
      if (!added) return out;
    }
  };
  return [
    ...roundRobin(words.filter((w) => !hard.get(w)!.doneToday)),
    ...roundRobin(words.filter((w) => hard.get(w)!.doneToday)),
  ];
}

/** Есть ли у задания трудное слово. */
export const hasHardWord = (keys: string[], hard: HardMap) => keys.some((k) => hard.has(k));

/**
 * «Умная»: до n заданий недавно трудных слов (по одному на слово) — из списка в порядке приоритета
 * (сначала с подошедшим повторением, потом давно не виденные). Модуль ставит их сразу после ошибок.
 */
export function recoveredPicks<T>(
  ordered: T[],
  keysOf: (t: T) => string[],
  recovered: ReadonlyMap<string, number>,
  n: number = RECOVERED_SLOTS,
): T[] {
  if (!recovered.size || n <= 0) return [];
  const out: T[] = [];
  const used = new Set<string>();
  for (const it of ordered) {
    const word = keysOf(it).find((k) => recovered.has(k) && !used.has(k));
    if (!word) continue;
    used.add(word);
    out.push(it);
    if (out.length >= n) break;
  }
  return out;
}

/**
 * Что нужно подбору: трудные слова и недавно вышедшие из них. Засчитанные сегодня остаются
 * в группе, но в конце очереди (hardOrder): решать их дальше можно — это уже второй круг.
 */
export interface WordSets {
  hard: HardMap;
  recovered: ReadonlyMap<string, number>;
}
export const NO_WORDS: WordSets = { hard: new Map(), recovered: new Map() };
export const wordSets = (p: WordProgress): WordSets => ({ hard: hardMap(p.hard), recovered: p.recovered });

/**
 * Порядок заданий внутри трудного слова: 0 — последний ответ неверный; 1 — была ошибка, ещё не выучено;
 * 2 — новое или изучается без ошибок; 3 — выучено. Сначала то предложение, где ошибся.
 */
export function taskPriority(st: ItemState | undefined): number {
  if (!st) return 2;
  if (st.status === 'error') return 0;
  if (st.status === 'known') return 3;
  return st.lastErrorTs !== undefined ? 1 : 2;
}

/**
 * Трудные слова в заданиях (у пары — оба слова, если оба трудные): сколько всего и сколько из них
 * сегодня ещё не засчитано. total > 0 и left = 0 — всё прорешано, дальше второй круг.
 */
export function hardWordCount<T>(
  items: T[],
  keysOf: (t: T) => string[],
  hard: HardMap,
): { total: number; left: number } {
  const words = new Set<string>();
  for (const it of items) for (const k of keysOf(it)) if (hard.has(k)) words.add(k);
  return { total: words.size, left: [...words].filter((k) => !hard.get(k)!.doneToday).length };
}
