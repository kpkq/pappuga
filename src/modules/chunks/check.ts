import { isTypo } from '../../core/typo';
import { levenshtein } from '../../ui/diff';
import type { TypedErrorKind } from './types';

const DIACRITICS: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};
export const stripDiacritics = (s: string) => s.replace(/[ąćęłńóśźż]/g, (ch) => DIACRITICS[ch]);

/**
 * Нормализация для сравнения: регистр, лишние пробелы и пунктуация не важны
 * («Chodzi o to, że» = «chodzi o to że»). Диакритика сохраняется.
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,!?;:…"'«»„”“()–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const words = (s: string) => (s ? s.split(' ') : []);
const sortedKey = (ws: string[]) => [...ws].sort().join(' ');

/** Совпадает ли мультимножество слов shorter с частью longer (одно слово лишнее). */
function oneWordApart(shorter: string[], longer: string[]): boolean {
  if (longer.length !== shorter.length + 1) return false;
  const pool = [...longer];
  for (const w of shorter) {
    const k = pool.indexOf(w);
    if (k < 0) return false;
    pool.splice(k, 1);
  }
  return true;
}

const commonPrefix = (a: string, b: string) => {
  let k = 0;
  while (k < a.length && k < b.length && a[k] === b[k]) k++;
  return k;
};

/** Слова отличаются окончанием: общее начало ≥ 3 букв, разница — в последних ≤ 3 буквах. */
const endingOnly = (g: string, e: string) => {
  const p = commonPrefix(g, e);
  return p >= 3 && Math.max(g.length, e.length) - p <= 3;
};

/** Тип ошибки: given и expected уже нормализованы и не равны. */
export function classifyError(given: string, expected: string): TypedErrorKind {
  if (stripDiacritics(given) === stripDiacritics(expected)) return 'diacritic';
  const g = words(given);
  const e = words(expected);
  if (g.length === e.length && sortedKey(g) === sortedKey(e)) return 'order';
  if (oneWordApart(g, e)) return 'missing-word';
  if (oneWordApart(e, g)) return 'extra-word';
  if (g.length !== e.length) return 'other';

  const pairs = g.map((w, i) => [w, e[i]] as const).filter(([a, b]) => a !== b);
  if (pairs.length === 1 && endingOnly(pairs[0][0], pairs[0][1])) return 'ending';
  if (levenshtein(given, expected) <= 2) return 'typo';
  if (pairs.every(([a, b]) => endingOnly(a, b))) return 'ending';
  return 'other';
}

export interface TypedCheck {
  correct: boolean;
  /** Ближайший верный вариант (что показать как эталон) */
  expected: string;
  errorKind?: TypedErrorKind;
  diacriticOnly: boolean;
  /** Неверный ввод похож на опечатку (не в окончании слова) — можно «Засчитать опечатку» */
  typo: boolean;
}

/**
 * Проверка ввода. accepted[0] — основной вариант, остальные — допустимые.
 * wrong — заведомо неверные фразы (дистракторы): совпадение с ними — не опечатка.
 */
export function checkTyped(accepted: string[], given: string, wrong: string[] = []): TypedCheck {
  const g = normalize(given);
  const norm = accepted.map(normalize);
  const hit = norm.indexOf(g);
  if (hit >= 0) return { correct: true, expected: accepted[hit], diacriticOnly: false, typo: false };

  // ближайший вариант — по расстоянию без учёта диакритики, при равенстве — первый
  let best = 0;
  let bestDist = Infinity;
  norm.forEach((a, i) => {
    const d = levenshtein(stripDiacritics(g), stripDiacritics(a));
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  });
  const errorKind = classifyError(g, norm[best]);
  const otherForms = wrong.map(normalize);
  const typoAt = norm.findIndex((a) => isTypo(g, a, { otherForms }));
  return {
    correct: false,
    expected: accepted[typoAt >= 0 ? typoAt : best],
    errorKind,
    diacriticOnly: errorKind === 'diacritic',
    typo: typoAt >= 0,
  };
}
