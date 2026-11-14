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

export interface Distractor {
  form: string;
  case: Case;
  number: GNumber;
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

export interface Lexeme {
  lemma: string;
  translation: string;
  pos: Pos;
  gender: Gender;
  exception: boolean;
  exceptionNote?: string;
  forms: Record<GNumber, Record<Case, string | string[]>>;
}
