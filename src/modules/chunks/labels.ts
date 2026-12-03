import { localized, tp } from '../../core/i18n';
import type { ChunkErrorKind, ChunkType } from './types';

export const TYPE_LABELS: Record<ChunkType, string> = localized({
  polyword: { ru: 'Неизменяемые', pl: 'Nieodmienne' },
  collocation: { ru: 'Сочетания', pl: 'Kolokacje' },
  phrase: { ru: 'Готовые фразы', pl: 'Gotowe zwroty' },
  frame: { ru: 'Рамки', pl: 'Ramy' },
});

export const ERROR_KIND_LABELS: Record<ChunkErrorKind, string> = localized({
  case: { ru: 'не тот падеж', pl: 'zły przypadek' },
  prep: { ru: 'не тот предлог', pl: 'zły przyimek' },
  order: { ru: 'порядок слов', pl: 'szyk wyrazów' },
  word: { ru: 'не то слово', pl: 'złe słowo' },
  aspect: { ru: 'не тот вид глагола', pl: 'zły aspekt czasownika' },
  other: { ru: 'другая ошибка', pl: 'inny błąd' },
  diacritic: { ru: 'только диакритика', pl: 'tylko znaki diakrytyczne' },
  typo: { ru: 'опечатка', pl: 'literówka' },
  'missing-word': { ru: 'пропущено слово', pl: 'brakuje słowa' },
  'extra-word': { ru: 'лишнее слово', pl: 'zbędne słowo' },
  ending: { ru: 'не то окончание', pl: 'zła końcówka' },
});

/** 1 тема, 3 темы, 5 тем. */
export const topicsCount = (n: number) =>
  `${n} ${tp(n, { ru: ['тема', 'темы', 'тем'], pl: ['temat', 'tematy', 'tematów'] })}`;

/** 1 фраза, 3 фразы, 5 фраз. */
export function phrases(n: number): string {
  return `${n} ${tp(n, { ru: ['фраза', 'фразы', 'фраз'], pl: ['zwrot', 'zwroty', 'zwrotów'] })}`;
}
