import type { ChunkErrorKind, ChunkType } from './types';

export const TYPE_LABELS: Record<ChunkType, string> = {
  polyword: 'Неизменяемые',
  collocation: 'Сочетания',
  phrase: 'Готовые фразы',
  frame: 'Рамки',
};

export const ERROR_KIND_LABELS: Record<ChunkErrorKind, string> = {
  case: 'не тот падеж',
  prep: 'не тот предлог',
  order: 'порядок слов',
  word: 'не то слово',
  aspect: 'не тот вид глагола',
  other: 'другая ошибка',
  diacritic: 'только диакритика',
  typo: 'опечатка',
  'missing-word': 'пропущено слово',
  'extra-word': 'лишнее слово',
  ending: 'не то окончание',
};

const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ${one}`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
};

/** 1 тема, 3 темы, 5 тем. */
export const topicsCount = (n: number) => plural(n, 'тема', 'темы', 'тем');

/** 1 фраза, 3 фразы, 5 фраз. */
export function phrases(n: number): string {
  return plural(n, 'фраза', 'фразы', 'фраз');
}
