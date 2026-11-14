import type { AttemptDraft } from '../../core/session/useSession';
import type { Tag } from '../../core/types';
import { checkTyped, normalize } from './answer';
import { candidateCells, findCaseOfForm, makeDeclineExercise } from './decline';
import { candidatePronounPrompts, makePronounExercise } from './pronounExercises';
import { slotTags } from './tags';
import type { Case, FormVariant, GNumber, Lexeme, Pronoun, Sentence, Slot } from './types';

/** Режимы на основе предложений */
export type SentenceMode = 'choose-form' | 'choose-case' | 'type-form';
export type CasesMode = SentenceMode | 'decline' | 'pronouns';
export type SettingsMode = CasesMode | 'mixed';

export const CASES_MODES: { id: SettingsMode; title: string; hint: string }[] = [
  { id: 'choose-form', title: 'Выбери форму', hint: 'Вставь правильную форму слова из 4 вариантов' },
  { id: 'choose-case', title: 'Определи падеж', hint: 'Какой падеж у выделенного слова?' },
  { id: 'type-form', title: 'Впиши форму', hint: 'Напечатай форму слова в предложении сам' },
  { id: 'mixed', title: 'Микс', hint: '«Выбери форму» и «Определи падеж» вперемешку' },
  { id: 'decline', title: 'Просклоняй', hint: 'Слово без контекста → нужный падеж и число' },
  { id: 'pronouns', title: 'Местоимения', hint: 'Впиши форму местоимения: mu, jemu, niego…' },
];

export const isSentenceMode = (m: SettingsMode): m is SentenceMode | 'mixed' =>
  m === 'choose-form' || m === 'choose-case' || m === 'type-form' || m === 'mixed';

export interface SessionSettings {
  mode: SettingsMode;
  count: number;
  cases: Case[]; // пусто = все
  rules: string[]; // пусто = все (только режимы с предложениями)
  onlyExceptions: boolean; // режимы с предложениями и «Просклоняй»
  onlyPronouns: boolean; // только режимы с предложениями
}

export const DEFAULT_SETTINGS: SessionSettings = {
  mode: 'choose-form',
  count: 10,
  cases: [],
  rules: [],
  onlyExceptions: false,
  onlyPronouns: false,
};

export interface ContentBank {
  sentences: Sentence[];
  lexemes: Lexeme[];
  pronouns: Pronoun[];
}

export interface FormOption {
  form: string;
  case: Case;
  number: GNumber;
  variant?: FormVariant;
  correct: boolean;
}

interface SentenceExerciseBase {
  key: string;
  sentence: Sentence;
  slotIdx: number;
  slot: Slot;
  tags: Tag[];
}
export interface ChooseFormExercise extends SentenceExerciseBase {
  mode: 'choose-form';
  options: FormOption[];
}
export interface ChooseCaseExercise extends SentenceExerciseBase {
  mode: 'choose-case';
}
export interface TypeFormExercise extends SentenceExerciseBase {
  mode: 'type-form';
}
export interface DeclineExercise {
  mode: 'decline';
  key: string;
  itemId: string;
  lexeme: Lexeme;
  case: Case;
  number: GNumber;
  accepted: string[];
  tags: Tag[];
}
export type PronounContext = 'plain' | 'prep';
export interface PronounExercise {
  mode: 'pronouns';
  key: string;
  itemId: string;
  pronoun: Pronoun;
  case: Case;
  context: PronounContext;
  frame: string; // "Mama idzie do ___."
  accepted: string[];
  tags: Tag[];
}
export type SentenceExercise = ChooseFormExercise | ChooseCaseExercise | TypeFormExercise;
export type CasesExercise = SentenceExercise | DeclineExercise | PronounExercise;

export const isSentenceExercise = (e: CasesExercise): e is SentenceExercise =>
  e.mode === 'choose-form' || e.mode === 'choose-case' || e.mode === 'type-form';

type Rng = () => number;

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const newKey = (base: string, rng: Rng) => `${base}#${Math.floor(rng() * 1e9)}`;

/** Все слоты предложений, подходящие под фильтры. */
export function candidateSlots(
  sentences: Sentence[],
  s: Pick<SessionSettings, 'cases' | 'rules' | 'onlyExceptions'> & { onlyPronouns?: boolean },
) {
  const out: { sentence: Sentence; slotIdx: number }[] = [];
  for (const sentence of sentences) {
    sentence.slots.forEach((slot, slotIdx) => {
      if (s.cases.length && !s.cases.includes(slot.case)) return;
      if (s.rules.length && !s.rules.includes(slot.rule)) return;
      if (s.onlyExceptions && !slot.exception) return;
      if (s.onlyPronouns && slot.pos !== 'pron') return;
      out.push({ sentence, slotIdx });
    });
  }
  return out;
}

/** Сколько разных заданий доступно под настройки. */
export function countAvailable(bank: ContentBank, s: SessionSettings): number {
  if (s.mode === 'decline') return candidateCells(bank.lexemes, s).length;
  if (s.mode === 'pronouns') return candidatePronounPrompts(bank.pronouns, s).length;
  return candidateSlots(bank.sentences, s).length;
}

export function makeExercise(
  sentence: Sentence,
  slotIdx: number,
  mode: SentenceMode,
  rng: Rng = Math.random,
): SentenceExercise {
  const slot = sentence.slots[slotIdx];
  const base = {
    key: newKey(`${sentence.id}#${slotIdx}#${mode}`, rng),
    sentence,
    slotIdx,
    slot,
    tags: [...slotTags(slot), `mode:${mode}`],
  };
  if (mode === 'choose-case' || mode === 'type-form') return { ...base, mode };
  const options: FormOption[] = shuffle(
    [
      { form: slot.answer, case: slot.case, number: slot.number, correct: true },
      ...slot.distractors.map((d) => ({ ...d, correct: false })),
    ],
    rng,
  );
  return { ...base, mode, options };
}

/** Собирает подход: случайные задания без повторов, не больше settings.count. */
export function buildExercises(bank: ContentBank, settings: SessionSettings, rng: Rng = Math.random): CasesExercise[] {
  const { mode, count } = settings;
  if (mode === 'decline')
    return shuffle(candidateCells(bank.lexemes, settings), rng)
      .slice(0, count)
      .map((c) => makeDeclineExercise(c, newKey(`decline#${c.lexeme.lemma}#${c.number}#${c.case}`, rng)));
  if (mode === 'pronouns')
    return shuffle(candidatePronounPrompts(bank.pronouns, settings), rng)
      .slice(0, count)
      .map((p) => makePronounExercise(p, newKey(`pron#${p.pronoun.lemma}#${p.case}#${p.context}`, rng)));

  return shuffle(candidateSlots(bank.sentences, settings), rng)
    .slice(0, count)
    .map(({ sentence, slotIdx }) => {
      const m: SentenceMode = mode === 'mixed' ? (rng() < 0.5 ? 'choose-form' : 'choose-case') : mode;
      return makeExercise(sentence, slotIdx, m, rng);
    });
}

/** Те же задания заново (для «Повторить ошибки»), с перемешанными вариантами. */
export function rebuildExercises(exs: CasesExercise[], rng: Rng = Math.random): CasesExercise[] {
  return shuffle(exs, rng).map((e) => {
    if (isSentenceExercise(e)) return makeExercise(e.sentence, e.slotIdx, e.mode, rng);
    return { ...e, key: newKey(e.key, rng) };
  });
}

function draftBase(ex: SentenceExercise) {
  return { module: 'cases', mode: ex.mode, itemId: ex.sentence.id, slot: ex.slotIdx, tags: ex.tags };
}

export function gradeChooseForm(ex: ChooseFormExercise, option: FormOption): AttemptDraft {
  return {
    ...draftBase(ex),
    correct: option.correct,
    expected: ex.slot.answer,
    given: option.form,
    givenCategory: option.case,
  };
}

export function gradeChooseCase(ex: ChooseCaseExercise, picked: Case): AttemptDraft {
  return {
    ...draftBase(ex),
    correct: picked === ex.slot.case,
    expected: ex.slot.case,
    given: picked,
    givenCategory: picked,
  };
}

/**
 * «Впиши форму»: точная проверка с учётом диакритики. Если введена форма одного из
 * дистракторов или другая клетка парадигмы из словаря — записываем её падеж.
 */
export function gradeTypeForm(ex: TypeFormExercise, given: string, lexemes: Lexeme[] = []): AttemptDraft {
  const { correct, diacriticOnly } = checkTyped([ex.slot.answer], given);
  let givenCategory: string | undefined = correct ? ex.slot.case : undefined;
  if (!correct) {
    const g = normalize(given);
    givenCategory = ex.slot.distractors.find((d) => normalize(d.form) === g)?.case;
    const lx = lexemes.find((l) => l.lemma === ex.slot.lemma);
    if (!givenCategory && lx) givenCategory = findCaseOfForm(lx, given, ex.slot.number, ex.slot.case);
  }
  return {
    ...draftBase(ex),
    correct,
    expected: ex.slot.answer,
    given: given.trim(),
    givenCategory,
    diacriticOnly: diacriticOnly || undefined,
  };
}

/** Слово-триггер без пометок в скобках: "na (куда?)" → "na". */
export function triggerBase(word: string): string {
  return word.replace(/\(.*?\)/g, '').trim();
}

/** Текст задания одной строкой — для итога подхода. */
export function exercisePrompt(ex: CasesExercise): string {
  if (isSentenceExercise(ex))
    return ex.sentence.text.replace(/\{(\d+)\}/g, (_, i) => ex.sentence.slots[Number(i)]?.answer ?? '');
  if (ex.mode === 'pronouns') return `${ex.frame.replace('___', `(${ex.pronoun.lemma})`)}`;
  return `${ex.lexeme.lemma}`;
}
