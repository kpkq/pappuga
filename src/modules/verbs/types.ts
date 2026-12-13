// Модуль «Глаголы» (SPEC §16): формы наклонений из таблиц Викисловаря.

export type Aspect = 'pf' | 'impf';
export type Mood = 'imp' | 'cond';

export const PRES_CELLS = ['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'] as const;
export type PresCell = (typeof PRES_CELLS)[number];

/** Повелительное: 3sg / 3pl — с niech («niech zrobi»); 1sg не берём. */
export const IMP_CELLS = ['2sg', '3sg', '1pl', '2pl', '3pl'] as const;
export type ImpCell = (typeof IMP_CELLS)[number];

/** Условное: ед. ч. — род m / f (n — только 3sg), мн. ч. — м.-личн. / прочие. */
export const COND_CELLS = [
  '1sg:m',
  '1sg:f',
  '2sg:m',
  '2sg:f',
  '3sg:m',
  '3sg:f',
  '3sg:n',
  '1pl:m-pers',
  '1pl:other',
  '2pl:m-pers',
  '2pl:other',
  '3pl:m-pers',
  '3pl:other',
] as const;
export type CondCell = (typeof COND_CELLS)[number];

/** Прошедшее, 3 лицо — для «gdyby» (gdybym zrobiła). */
export const PAST_CELLS = ['3sg:m', '3sg:f', '3sg:n', '3pl:m-pers', '3pl:other'] as const;
export type PastCell = (typeof PAST_CELLS)[number];

export type FormValue = string | string[];

export interface Verb {
  lemma: string;
  translation: string;
  aspect: Aspect;
  /** Место среди частотных глаголов; нет — из ручного списка */
  rank?: number;
  /** Видовая пара (есть в списке, вид противоположный) */
  pair?: string;
  /** Настоящее время (у совершенного вида — простое будущее) */
  pres: Record<PresCell, FormValue>;
  past: Record<PastCell, FormValue>;
  /** Нет — у глагола нет повелительного (móc, musieć) */
  imp?: Partial<Record<ImpCell, FormValue>>;
  cond: Record<CondCell, FormValue>;
}

export const formsOf = (v: FormValue | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Предложение с пропуском (SPEC §16.2): ответ — форма клетки `cell` глагола `lemma` из verbs.json. */
export interface VerbSentence {
  id: string;
  /** Текст с одним пропуском {0} */
  text: string;
  /** Перевод на русский — виден сразу */
  ru: string;
  lemma: string;
  /** Клетка-ответ: imp:2sg, pol:pan, neg:2pl, cond:1sg:f, gdyby:3pl:m-pers */
  cell: string;
  /** Слова текста, по которым видно лицо, число, род и наклонение */
  clue: string[];
}
