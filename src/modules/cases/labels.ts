import type { Case, FormVariant, Gender, GNumber, Pos, TriggerType } from './types';

export const VARIANT_LABELS: Record<FormVariant, string> = {
  short: 'краткая форма',
  long: 'полная форма',
  'n-form': 'форма с n- (только после предлога)',
  'no-n': 'форма без n- (без предлога)',
};

export const CASE_LABELS: Record<Case, { pl: string; ru: string; question: string }> = {
  M: { pl: 'Mianownik', ru: 'Именительный', question: 'kto? co?' },
  D: { pl: 'Dopełniacz', ru: 'Родительный', question: 'kogo? czego?' },
  C: { pl: 'Celownik', ru: 'Дательный', question: 'komu? czemu?' },
  B: { pl: 'Biernik', ru: 'Винительный', question: 'kogo? co?' },
  N: { pl: 'Narzędnik', ru: 'Творительный', question: 'z kim? z czym?' },
  Ms: { pl: 'Miejscownik', ru: 'Предложный', question: 'o kim? o czym?' },
  W: { pl: 'Wołacz', ru: 'Звательный', question: 'o!' },
};

export const GENDER_LABELS: Record<Gender, string> = {
  'm-pers': 'м. р. лично-мужской',
  'm-anim': 'м. р. одушевлённый',
  'm-inan': 'м. р. неодушевлённый',
  f: 'ж. р.',
  n: 'ср. р.',
};

export const NUMBER_LABELS: Record<GNumber, string> = { sg: 'ед. ч.', pl: 'мн. ч.' };

export const POS_LABELS: Record<Pos, string> = {
  noun: 'существительное',
  adj: 'прилагательное',
  pron: 'местоимение',
  num: 'числительное',
};

export const TRIGGER_LABELS: Record<TriggerType, string> = {
  prep: 'предлог',
  verb: 'глагол',
  negation: 'отрицание',
  numeral: 'числительное',
  quantity: 'слово количества',
  construction: 'конструкция',
  none: 'без триггера',
};
