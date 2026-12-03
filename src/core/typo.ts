// «Засчитать опечатку»: общий для модулей разбор, похож ли неверный ввод на опечатку.
// Ядро ничего не знает о падежах: модуль передаёт, где в слове начинается «окончание»
// (там опечатки не засчитываются) и какие строки — другие настоящие формы.
import type { Attempt } from './types';

/** Тег попытки, засчитанной как опечатка (кнопка «Засчитать опечатку»). */
export const TYPO_ACCEPTED = 'typo-accepted';

/** Последние буквы слова, где опечатка не засчитывается: там окончание, от него зависит форма. */
export const ENDING_ZONE = 2;

/** Сколько опечаток допускается во всём ответе: одна, и ещё по одной на каждые 20 букв. */
export const maxTypos = (letters: number) => Math.max(1, Math.floor(letters / 20));

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Если given получается из expected одной правкой (замена, лишняя или пропущенная буква,
 * две соседние буквы переставлены) — индекс в expected, который правка задевает
 * (для перестановки — правая буква; для лишней буквы — позиция, перед которой она вставлена).
 * Иначе null.
 */
export function singleEdit(given: string, expected: string): number | null {
  const g = [...given];
  const e = [...expected];
  let p = 0;
  while (p < g.length && p < e.length && g[p] === e[p]) p++;
  const tail = (a: string[], from: number) => a.slice(from).join('');
  if (g.length === e.length) {
    if (p === e.length) return null; // строки равны
    if (tail(g, p + 1) === tail(e, p + 1)) return p;
    if (p + 1 < e.length && g[p] === e[p + 1] && g[p + 1] === e[p] && tail(g, p + 2) === tail(e, p + 2)) return p + 1;
    return null;
  }
  if (g.length === e.length + 1) return tail(g, p + 1) === tail(e, p) ? p : null;
  if (g.length + 1 === e.length) return tail(g, p) === tail(e, p + 1) ? p : null;
  return null;
}

export interface TypoOptions {
  /**
   * С какого индекса слово expected считается окончанием (правки там — не опечатка).
   * По умолчанию — последние ENDING_ZONE букв.
   */
  protectFrom?: (word: string, wordIndex: number) => number;
  /** Другие настоящие формы: совпадение с ними — грамматическая ошибка, а не опечатка. */
  otherForms?: readonly string[];
}

/**
 * Похож ли неверный ввод на опечатку: те же слова, в каждом слове не больше одной правки
 * (польская буква без «хвостика» — тоже правка), правка не в окончании, всего правок
 * не больше maxTypos, и ввод не совпадает с другой настоящей формой.
 */
export function isTypo(given: string, expected: string, opts: TypoOptions = {}): boolean {
  const g = norm(given);
  const e = norm(expected);
  if (!g || g === e) return false;
  if (opts.otherForms?.some((f) => norm(f) === g)) return false;
  const gw = g.split(' ');
  const ew = e.split(' ');
  if (gw.length !== ew.length) return false;
  const protect = opts.protectFrom ?? ((w: string) => [...w].length - ENDING_ZONE);
  let edits = 0;
  for (let i = 0; i < ew.length; i++) {
    if (gw[i] === ew[i]) continue;
    const at = singleEdit(gw[i], ew[i]);
    if (at === null || at >= protect(ew[i], i)) return false;
    edits++;
  }
  return edits > 0 && edits <= maxTypos([...e.replace(/ /g, '')].length);
}

/** Длина общего начала всех строк (в символах). */
export function commonPrefixLength(words: readonly string[]): number {
  if (!words.length) return 0;
  const chars = words.map((w) => [...norm(w)]);
  let k = 0;
  while (chars.every((c) => k < c.length && c[k] === chars[0][k])) k++;
  return k;
}

/** Попытка (или её часть) похожа на опечатку и её ещё можно засчитать. */
const acceptable = (a: Attempt) => !a.correct && !!a.typo;

/** Есть что засчитать: основная попытка или какая-то из частей составного ответа. */
export const canAcceptTypo = (a: Attempt) => acceptable(a) || (a.parts ?? []).some(acceptable);

export const isTypoAccepted = (a: Attempt) =>
  a.tags.includes(TYPO_ACCEPTED) || (a.parts ?? []).some((p) => p.tags.includes(TYPO_ACCEPTED));

const accept1 = (a: Attempt): Attempt => (acceptable(a) ? { ...a, correct: true, tags: [...a.tags, TYPO_ACCEPTED] } : a);
const undo1 = (a: Attempt): Attempt =>
  a.tags.includes(TYPO_ACCEPTED) ? { ...a, correct: false, tags: a.tags.filter((t) => t !== TYPO_ACCEPTED) } : a;

/**
 * «Засчитать опечатку»: та же попытка становится верной, тег typo-accepted; что введено, сохраняется.
 * У составного ответа засчитываются только слова с опечаткой.
 */
export const acceptTypo = (a: Attempt): Attempt => ({
  ...accept1(a),
  ...(a.parts ? { parts: a.parts.map(accept1) } : {}),
});

/** Отмена «Засчитать опечатку» (до «Дальше»). */
export const undoTypo = (a: Attempt): Attempt => ({
  ...undo1(a),
  ...(a.parts ? { parts: a.parts.map(undo1) } : {}),
});
