// Статистика по наборам «Частая путаница» (SPEC §7): точность по сторонам, что на что меняешь, динамика.
// Считается из всех ответов на правила набора — даже если подход был не по набору.
import { tagValues } from '../../core/stats/aggregate';
import { shiftDay } from '../../core/stats/levels';
import { startOfDay } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { normalize } from './answer';
import type { Confusion } from './confusions';
import type { Dictionary } from './exercises';
import { adjColumn, adjColumnForms, lexemeForms, type Case, type Gender, type GNumber } from './types';

/**
 * Что именно перепутано: номер стороны, чью форму взял; для набора про окончания — base (не изменил слово),
 * gen (форма Dopełniacza), e-ending (-ę там, где его нет). spelling — опечатка или «хвостики», other — всё остальное.
 */
export type Mix = number | 'base' | 'gen' | 'e-ending' | 'spelling' | 'other';

/** Одно задание набора: пара «прил. + сущ.» — один ответ, неверный, если неверно любое слово. */
export interface ConfusionTask {
  ts: number;
  side: number;
  ok: boolean;
  mix?: Mix;
  trap?: string;
  /** Неверные ответы задания (у пары может быть два) */
  wrong: Attempt[];
}

export interface Score {
  total: number;
  correct: number;
}
export interface MixCount {
  side: number;
  mix: Mix;
  count: number;
}
export interface ConfusionReport {
  score: Score;
  sides: Score[];
  /** Путаница, частая — первой; без spelling и other */
  mixes: MixCount[];
  spelling: number;
  other: number;
  traps: { word: string; wrong: number; total: number }[];
}

const AGREEMENT = 'error-kind:agreement';
const tag = (a: Attempt, prefix: string): string | undefined => tagValues(a.tags, prefix)[0];

/** Есть ли у слова из ответа такая форма в этом падеже и числе; undefined — слова нет в словаре. */
function formFinder(a: Attempt, dict: Dictionary): ((c: Case, n: GNumber) => boolean) | undefined {
  const lemma = tag(a, 'lemma');
  const g = normalize(a.given);
  const pos = tag(a, 'pos');
  if (pos === 'noun') {
    const lx = dict.lexemes.find((l) => l.lemma === lemma);
    return lx && ((c, n) => lexemeForms(lx, n, c).some((f) => normalize(f) === g));
  }
  if (pos === 'adj') {
    const adj = dict.adjectives?.find((x) => x.lemma === lemma);
    const gender = tag(a, 'gender') as Gender;
    return adj && ((c, n) => adjColumnForms(adj, adjColumn(gender, n), c).some((f) => normalize(f) === g));
  }
  return undefined;
}

/** Что перепутано в неверном ответе. */
export function mixOf(c: Confusion, side: number, a: Attempt, dict: Dictionary): Mix {
  const rest: Mix = a.diacriticOnly || a.typo ? 'spelling' : 'other';
  if (a.tags.includes('error-missed')) return 'other'; // «Найди ошибку»: форму он не вводил
  if (a.tags.includes(AGREEMENT)) return c.kind === 'gender' ? 1 - side : 'other';
  const expected = tag(a, 'case') as Case;
  const number = (tag(a, 'number') ?? 'sg') as GNumber;
  const otherNumber: GNumber = number === 'sg' ? 'pl' : 'sg';
  const named = a.mode === 'choose-case'; // ответ — название падежа, а не форма
  const has = named || !a.given ? undefined : formFinder(a, dict);
  // одна форма бывает в нескольких падежах (samochody — M и B), а в givenCategory только один: смотрим в таблицу
  const isCase = (x: Case) => a.givenCategory === x || !!has?.(x, number);

  if (c.kind === 'gender') {
    if (named || tag(a, 'rule') !== 'acc_pl_virile') return rest;
    // Biernik мн. ч.: у мужчин = Dopełniacz (studentów), у остальных = Mianownik (koty)
    return isCase(side === 1 ? 'D' : 'M') ? 1 - side : rest;
  }
  if (c.kind === 'ending') {
    if (named) return 'other';
    if (isCase('M')) return 'base';
    if (isCase('D')) return 'gen';
    if (normalize(a.given).endsWith('ę') && !normalize(a.expected).endsWith('ę')) return 'e-ending';
    return rest;
  }

  const others = c.sides.map((s, i) => ({ i, cases: s.cases })).filter((s) => s.i !== side);
  const find = (ok: (x: Case) => boolean) => others.find((s) => s.cases.some(ok))?.i;
  const byCategory = find((x) => x === a.givenCategory);
  if (!has) return byCategory ?? rest;
  const sameNumber = (x: Case) => has(x, number);
  if (byCategory !== undefined && c.sides[byCategory].cases.some(sameNumber)) return byCategory;
  const inNumber = find(sameNumber);
  if (inNumber !== undefined) return inNumber;
  // падеж верный, перепутано число — это не путаница набора
  if (has(expected, otherNumber)) return 'other';
  return byCategory ?? find((x) => has(x, otherNumber)) ?? rest;
}

const mixRank = (m: Mix) => (m === 'spelling' ? 2 : m === 'other' ? 1 : 0);

/** Задания набора из ответов (плоский список: части пар — отдельными записями). */
export function confusionTasks(attempts: Attempt[], c: Confusion, dict: Dictionary): ConfusionTask[] {
  const groups = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const rule = tag(a, 'rule');
    if (!rule || !c.rules.includes(rule)) continue;
    const id = a.partOf ?? a.id;
    const g = groups.get(id);
    if (g) g.push(a);
    else groups.set(id, [a]);
  }
  return [...groups.values()].map((list) => {
    const main = list.find((a) => !a.partOf) ?? list[0];
    const side = c.sideOf({ rule: tag(main, 'rule')!, gender: tag(main, 'gender') as Gender });
    const wrong = list.filter((a) => !a.correct);
    const mix = wrong.map((a) => mixOf(c, side, a, dict)).sort((x, y) => mixRank(x) - mixRank(y))[0];
    return { ts: main.ts, side, ok: !wrong.length, mix, trap: tag(main, c.trapBy), wrong };
  });
}

const score = (tasks: ConfusionTask[]): Score => ({ total: tasks.length, correct: tasks.filter((x) => x.ok).length });
export const accuracy = (s: Score) => (s.total ? s.correct / s.total : 0);

export function confusionReport(c: Confusion, tasks: ConfusionTask[]): ConfusionReport {
  const mixes = new Map<string, MixCount>();
  const traps = new Map<string, { word: string; wrong: number; total: number }>();
  let spelling = 0;
  let other = 0;
  for (const x of tasks) {
    if (x.trap) {
      const w = traps.get(x.trap) ?? { word: x.trap, wrong: 0, total: 0 };
      w.total++;
      if (!x.ok && x.mix !== 'spelling') w.wrong++;
      traps.set(x.trap, w);
    }
    if (x.mix === undefined) continue;
    if (x.mix === 'spelling') spelling++;
    else if (x.mix === 'other') other++;
    else {
      const k = `${x.side}|${x.mix}`;
      const m = mixes.get(k) ?? { side: x.side, mix: x.mix, count: 0 };
      m.count++;
      mixes.set(k, m);
    }
  }
  return {
    score: score(tasks),
    sides: c.sides.map((_, i) => score(tasks.filter((x) => x.side === i))),
    mixes: [...mixes.values()].sort((a, b) => b.count - a.count),
    spelling,
    other,
    traps: [...traps.values()]
      .filter((w) => w.wrong > 0)
      .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total),
  };
}

/** «Сейчас» — последние 2 недели; меньше MIN_RECENT ответов за них — берём всё время. */
export const RECENT_DAYS = 14;
export const MIN_RECENT = 10;
/** Меньше ответов на набор — процент не показываем. */
export const MIN_ANSWERS = 5;
const WEEKS = 8;
const MIN_WEEKS = 4;

export interface WeekScore extends Score {
  /** Начало первого и последнего дня недели */
  from: number;
  to: number;
}

export interface ConfusionStats {
  confusion: Confusion;
  report: ConfusionReport;
  /** report — за последние 2 недели (иначе за всё время) */
  recent: boolean;
  /** Точность до последних 2 недель — для «было N%»; нет — сравнивать не с чем */
  before?: Score;
  /** По неделям: последняя — 7 дней до сегодня включительно */
  weeks: WeekScore[];
  /** Последние ошибки (без опечаток), свежие — первыми */
  mistakes: ConfusionTask[];
}

export function confusionStats(attempts: Attempt[], c: Confusion, dict: Dictionary, now = Date.now()): ConfusionStats {
  const tasks = confusionTasks(attempts, c, dict);
  const today = startOfDay(now);
  const since = shiftDay(today, -(RECENT_DAYS - 1));
  const fresh = tasks.filter((x) => x.ts >= since);
  const old = tasks.filter((x) => x.ts < since);
  const recent = fresh.length >= MIN_RECENT;

  const weeks: WeekScore[] = [];
  for (let i = WEEKS - 1; i >= 0; i--) {
    const from = shiftDay(today, -(7 * i + 6));
    const end = shiftDay(today, -7 * i + 1);
    weeks.push({ from, to: shiftDay(today, -7 * i), ...score(tasks.filter((x) => x.ts >= from && x.ts < end)) });
  }
  const first = weeks.findIndex((w) => w.total > 0);
  return {
    confusion: c,
    report: confusionReport(c, recent ? fresh : tasks),
    recent,
    before: recent && old.length >= MIN_RECENT ? score(old) : undefined,
    weeks: weeks.slice(Math.min(first < 0 ? WEEKS : first, WEEKS - MIN_WEEKS)),
    mistakes: tasks
      .filter((x) => !x.ok && x.mix !== 'spelling' && !x.wrong.some((a) => a.tags.includes('error-missed')))
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 3),
  };
}
