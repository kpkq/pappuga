// Статистика модуля «Глаголы» (SPEC §16.4, этап 24).
import { tagValues } from '../../core/stats/aggregate';
import {
  levelHistory,
  levelOf,
  MEMORY_LEVELS,
  zeroCounts,
  type DayLevels,
  type LevelThresholds,
  type MemoryLevel,
} from '../../core/stats/levels';
import type { Attempt } from '../../core/types';
import {
  candidates,
  candKey,
  DEFAULT_VERB_SETTINGS,
  verbKey,
  verbStates,
  type Candidate,
  type StateMap,
  type VerbMode,
} from './exercises';
import type { Verb } from './types';

/** Задание для уровней памяти: ключ статуса (навык | itemId) и что это. */
export interface VerbItem {
  key: string;
  lemma: string;
  cell: string;
  sentence?: string;
  /** «jest / są»: id предложения */
  copula?: string;
}

const itemOf = (c: Candidate): VerbItem => ({
  key: candKey(c),
  lemma: c.verb.lemma,
  cell: c.cell,
  ...(c.sentence ? { sentence: c.sentence.id } : {}),
  ...(c.copula ? { copula: c.copula.id } : {}),
});

/** Все задания режима — все глаголы, без фильтров формы подхода. */
export const modeItems = (verbs: Verb[], mode: VerbMode): VerbItem[] =>
  candidates(verbs, { ...DEFAULT_VERB_SETTINGS, modes: [mode], top: 0, hard: false }, mode).map(itemOf);

/** Задания по уровням: уровень → ключи. */
export function verbLevels(items: VerbItem[], states: StateMap, th: LevelThresholds): Record<MemoryLevel, string[]> {
  const out = Object.fromEntries(MEMORY_LEVELS.map((l) => [l, [] as string[]])) as Record<MemoryLevel, string[]>;
  for (const it of items) out[levelOf(states.get(it.key), th)].push(it.key);
  return out;
}

/** Динамика уровней заданий режима; ошибки за день — только по ответам на эти задания. */
export function verbHistory(attempts: Attempt[], items: VerbItem[], th: LevelThresholds, now: number = Date.now()): DayLevels[] {
  const keys = new Set(items.map((x) => x.key));
  return levelHistory(
    attempts.filter((a) => {
      const k = verbKey(a);
      return k !== null && keys.has(k);
    }),
    (upto, end) => {
      const states = verbStates(upto, end);
      const counts = zeroCounts();
      for (const it of items) counts[levelOf(states.get(it.key), th)]++;
      return counts;
    },
    now,
  );
}

/** Нужная клетка задания — из тега `cell:`. */
const cellOf = (a: Attempt) => tagValues(a.tags, 'cell')[0];
const lemmaOf = (a: Attempt) => tagValues(a.tags, 'lemma')[0];

export interface Confusion {
  /** Нужная клетка */
  expected: string;
  /** Что ввели или выбрали вместо неё */
  given: string;
  count: number;
}

/** «Нужна → выбрана»: неверные ответы, совпавшие с другой клеткой; по убыванию. */
export function confusions(attempts: Attempt[], limit = 10): Confusion[] {
  const m = new Map<string, Confusion>();
  for (const a of attempts) {
    if (a.correct || !a.givenCategory) continue;
    const expected = cellOf(a);
    if (!expected || expected === a.givenCategory) continue;
    const k = `${expected}>${a.givenCategory}`;
    const e = m.get(k) ?? { expected, given: a.givenCategory, count: 0 };
    e.count++;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.expected.localeCompare(b.expected)).slice(0, limit);
}

export interface ProblemForm {
  itemId: string;
  lemma: string;
  cell: string;
  /** id предложения, если это задание «В предложении» */
  sentence?: string;
  /** id предложения «jest / są» */
  copula?: string;
  total: number;
  errors: number;
  accuracy: number;
  /** Последний неверный ответ */
  lastWrong?: string;
  lastWrongMode?: string;
}

/** Трудные места: формы и предложения с ошибками, не меньше minTotal ответов, сначала худшие. */
export function problemForms(attempts: Attempt[], opts: { minTotal?: number; limit?: number } = {}): ProblemForm[] {
  const { minTotal = 2, limit = 10 } = opts;
  const m = new Map<string, ProblemForm & { lastTs: number }>();
  for (const a of [...attempts].sort((x, y) => x.ts - y.ts)) {
    const e = m.get(a.itemId) ?? {
      itemId: a.itemId,
      lemma: lemmaOf(a) ?? '',
      cell: cellOf(a) ?? '',
      ...(a.itemId.startsWith('verb-sentence:') ? { sentence: a.itemId.slice('verb-sentence:'.length) } : {}),
      ...(a.itemId.startsWith('verb-copula:') ? { copula: a.itemId.slice('verb-copula:'.length) } : {}),
      total: 0,
      errors: 0,
      accuracy: 0,
      lastTs: 0,
    };
    e.total++;
    if (!a.correct) {
      e.errors++;
      e.lastWrong = a.given;
      e.lastWrongMode = a.mode;
    }
    m.set(a.itemId, e);
  }
  return [...m.values()]
    .filter((e) => e.total >= minTotal && e.errors > 0)
    .map(({ lastTs: _, ...e }) => ({ ...e, accuracy: (e.total - e.errors) / e.total }))
    .sort((a, b) => a.accuracy - b.accuracy || b.errors - a.errors)
    .slice(0, limit);
}

/** Число и род одной подписью: «ед. ч. · ж.», «мн. ч. · м.-личн.». Ключ — `sg:f`. */
export function numberGender(a: Attempt): string | undefined {
  const n = tagValues(a.tags, 'number')[0];
  if (!n) return undefined;
  const g = tagValues(a.tags, 'gender')[0];
  return g ? `${n}:${g}` : n;
}
