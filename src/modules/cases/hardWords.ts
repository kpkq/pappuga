// «Трудные слова» (SPEC §8): слова, в которых ты ошибаешься сейчас, а не когда-то.
import { tagValues } from '../../core/stats/aggregate';
import type { Attempt } from '../../core/types';

/**
 * Сколько последних ответов на слово смотреть. Не проценты (первая же ошибка дала бы 100%)
 * и не ошибки за всё время (старые ошибки давно выученного слова висели бы вечно):
 * трудность — сколько из последних HARD_WINDOW ответов на слово неверные.
 */
export const HARD_WINDOW = 5;

export interface HardWord {
  lemma: string;
  /** Неверных среди последних HARD_WINDOW ответов */
  errors: number;
  /** Сколько ответов в окне (меньше HARD_WINDOW, если слово встречалось реже) */
  recent: number;
  /** Ответов и ошибок за всё время — для справки */
  total: number;
  totalErrors: number;
  lastErrorTs: number;
}

/** Леммы ответов по падежам; у пары «прил. + сущ.» каждое слово — своя попытка со своей леммой. */
const lemmaOf = (a: Attempt) => tagValues(a.tags, 'lemma')[0];

/**
 * Трудные слова: хотя бы одна ошибка в последних window ответах. Сначала больше ошибок в окне,
 * при равенстве — недавняя ошибка раньше.
 */
export function hardWords(attempts: Attempt[], window: number = HARD_WINDOW): HardWord[] {
  const byLemma = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (a.module !== 'cases') continue;
    const lemma = lemmaOf(a);
    if (!lemma) continue;
    const list = byLemma.get(lemma);
    if (list) list.push(a);
    else byLemma.set(lemma, [a]);
  }
  const out: HardWord[] = [];
  for (const [lemma, list] of byLemma) {
    list.sort((x, y) => x.ts - y.ts);
    const recent = list.slice(-window);
    const errors = recent.filter((a) => !a.correct).length;
    if (!errors) continue;
    const wrong = list.filter((a) => !a.correct);
    out.push({
      lemma,
      errors,
      recent: recent.length,
      total: list.length,
      totalErrors: wrong.length,
      lastErrorTs: wrong[wrong.length - 1].ts,
    });
  }
  return out.sort((a, b) => b.errors - a.errors || b.lastErrorTs - a.lastErrorTs);
}

/** Лемма → ошибок в окне: для подбора заданий. */
export type HardMap = ReadonlyMap<string, number>;
export const hardMap = (words: HardWord[]): HardMap => new Map(words.map((w) => [w.lemma, w.errors]));
