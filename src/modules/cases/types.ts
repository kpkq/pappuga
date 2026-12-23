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
  /**
   * Только у слов, которые согласуются (прилагательные, местоимения, числительные): форма другого рода.
   * Тогда падеж и число могут совпадать с ответом: dużej вместо dużym (w dużym mieście), te вместо ci (ci studenci).
   */
  gender?: Gender;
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
  /** Другие верные ответы в этом же предложении (banana / banan, chleba / chleb): при вводе засчитываются. */
  variants?: string[];
  tags?: string[];
  /**
   * Только у прилагательного: номер слота существительного, с которым оно согласуется (падеж, число, род те же).
   * Нет — прилагательное отдельно от слота-существительного: coś nowego, chłopcy są zmęczeni (триггер construction).
   */
  agreesWith?: number;
}

export interface Sentence {
  id: string;
  /** Текст со слотами {0}, {1}, ... */
  text: string;
  translation: string;
  slots: Slot[];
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

/** Гайд «Как выбрать падеж» (SPEC §10, этап 9a). */
export interface GuideExample {
  pl: string;
  ru: string;
}

/** Ситуация-сигнал, по которой узнают падеж. */
export interface GuideItem {
  id: string;
  signal: string;
  explanation: string;
  examples: GuideExample[];
  /** Правило тренажёра, если ситуация с ним совпадает */
  rule?: string;
  /** Слова-триггеры, по которым ошибка в задании ведёт именно сюда, если у правила несколько ситуаций */
  triggers?: string[];
  /** Польский расходится с русским */
  trap?: boolean;
}

export interface GuideCase {
  case: Case;
  summary: string;
  items: GuideItem[];
}

export interface GuidePrepUse {
  case: Case;
  meaning: string;
  example: string;
  rule?: string;
}

export interface Guide {
  steps: { question: string; answer: string; cases: Case[] }[];
  /** Предлоги с несколькими падежами */
  prepositions: { prep: string; uses: GuidePrepUse[] }[];
  /** Предлоги с одним падежом */
  fixedPrepositions: { case: Case; preps: string[] }[];
  cases: GuideCase[];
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

/** Столбцы таблицы прилагательного — как в Викисловаре (ед. ч.: м. одуш. = м.-личн., м. неодуш., ж., ср.; мн. ч.: м.-личн., прочие). */
export const ADJ_COLUMNS = ['sg:m-anim', 'sg:m-inan', 'sg:f', 'sg:n', 'pl:m-pers', 'pl:other'] as const;
export type AdjColumn = (typeof ADJ_COLUMNS)[number];

/** Прилагательное из adjectives.json — формы только из Викисловаря (scripts/wiktionary-adjectives.ts). */
export interface Adjective {
  lemma: string;
  translation: string;
  /** Место среди частотных прилагательных; нет — слово из ручного списка */
  rank?: number;
  forms: Record<AdjColumn, Record<Case, string | string[]>>;
}

/** В каком столбце таблицы прилагательного стоит форма для существительного этого рода и числа. */
export function adjColumn(gender: Gender, n: GNumber): AdjColumn {
  if (n === 'pl') return gender === 'm-pers' ? 'pl:m-pers' : 'pl:other';
  if (gender === 'm-pers' || gender === 'm-anim') return 'sg:m-anim';
  if (gender === 'm-inan') return 'sg:m-inan';
  return gender === 'f' ? 'sg:f' : 'sg:n';
}

/** Формы клетки таблицы прилагательного. */
export const adjColumnForms = (adj: Adjective, col: AdjColumn, c: Case): string[] => {
  const v = adj.forms[col]?.[c];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
};

/** Формы прилагательного, согласованного с существительным данного рода и числа. */
export const adjForms = (adj: Adjective, gender: Gender, n: GNumber, c: Case): string[] =>
  adjColumnForms(adj, adjColumn(gender, n), c);
