export const CASES = ['M', 'D', 'C', 'B', 'N', 'Ms', 'W'] as const;
export type Case = (typeof CASES)[number];

export const GENDERS = ['m-pers', 'm-anim', 'm-inan', 'f', 'n'] as const;
export type Gender = (typeof GENDERS)[number];

export const NUMBERS = ['sg', 'pl'] as const;
export type GNumber = (typeof NUMBERS)[number];

export const POS_LIST = ['noun', 'adj', 'pron', 'num'] as const;
export type Pos = (typeof POS_LIST)[number];

export const TRIGGER_TYPES = [
  'prep',
  'verb',
  'negation',
  'numeral',
  'quantity',
  'construction',
  'none',
] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

/** Вариант формы того же падежа (для местоимений: mu/jemu, jego/niego). */
export const FORM_VARIANTS = ['short', 'long', 'n-form', 'no-n'] as const;
export type FormVariant = (typeof FORM_VARIANTS)[number];

export interface Distractor {
  form: string;
  case: Case;
  number: GNumber;
  /** Обязателен, если падеж и число совпадают с ответом (та же клетка, другая форма). */
  variant?: FormVariant;
}

export interface Slot {
  answer: string;
  lemma: string;
  case: Case;
  number: GNumber;
  gender: Gender;
  pos: Pos;
  trigger: { type: TriggerType; word: string };
  rule: string;
  exception: boolean;
  exceptionNote?: string;
  distractors: Distractor[];
  tags?: string[];
}

export interface Sentence {
  id: string;
  /** Текст со слотами {0}, {1}, ... */
  text: string;
  translation: string;
  slots: Slot[];
  verified: boolean;
  source: 'llm' | 'manual';
}

export interface Rule {
  id: string;
  /** Падежи, к которым относится правило (у правил про местоимения — несколько). */
  cases: Case[];
  title: string;
  explanation: string;
  examples: string[];
}

/** Формы местоимения в одном падеже. */
export interface PronounCell {
  /** Полные формы без предлога (jego, jemu, nas) */
  plain?: string[];
  /** Краткие формы без предлога (go, mu, cię) */
  short?: string[];
  /** Формы после предлога (niego, niemu, mnie) */
  prep?: string[];
}

export interface Pronoun {
  lemma: string;
  translation: string;
  /** У возвратного się числа нет — оно одно для всех лиц */
  number?: GNumber;
  /** Для ja/ty/my/wy род не определён */
  gender?: Gender;
  /** Возвратное (się / siebie / sobie / sobą): нет Mianownika */
  reflexive?: boolean;
  forms: Partial<Record<Case, PronounCell>>;
  /** Свои предложения-шаблоны (для się стандартные не подходят: объект = подлежащее) */
  frames?: Partial<Record<Case, { plain?: string; prep?: string }>>;
}

/** Справочник: окончание с примерами. */
export interface RefEnding {
  e: string; // "-owi"
  ex: string[]; // ["studentowi"]
  note?: string;
}

export interface RefCase {
  ru: string;
  questions: string;
  usage: string;
  prepositions: string[];
  verbs: string[];
  endings: Record<Gender, Record<GNumber, RefEnding[]>>;
  notes: string[];
  examples: { pl: string; ru: string }[];
}

export interface Reference {
  cases: Record<Case, RefCase>;
  summary: Record<Case, { m: string; f: string; n: string; pl: string }>;
  pronounNotes: string[];
}

export interface Lexeme {
  lemma: string;
  translation: string;
  pos: Pos;
  gender: Gender;
  exception: boolean;
  exceptionNote?: string;
  /** Место среди частотных существительных (1 = самое частое); нет — слово вне частотного списка */
  rank?: number;
  /** pl нет — слово без мн. ч. (czas, świat, pomoc) */
  forms: { sg: Record<Case, string | string[]>; pl?: Record<Case, string | string[]> };
}

/** Формы клетки парадигмы (пусто, если такой клетки нет — например, мн. ч. у czas). */
export const lexemeForms = (lx: Lexeme, n: GNumber, c: Case): string[] => {
  const v = lx.forms[n]?.[c];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
};
