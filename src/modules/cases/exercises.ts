import type { AttemptDraft } from '../../core/session/useSession';
import type { Tag } from '../../core/types';
import { slotTags } from './tags';
import type { Case, FormVariant, GNumber, Sentence, Slot } from './types';

export type CasesMode = 'choose-form' | 'choose-case';
export const CASES_MODES: { id: CasesMode | 'mixed'; title: string; hint: string }[] = [
  { id: 'choose-form', title: 'Выбери форму', hint: 'Вставь правильную форму слова из 4 вариантов' },
  { id: 'choose-case', title: 'Определи падеж', hint: 'Какой падеж у выделенного слова?' },
  { id: 'mixed', title: 'Микс', hint: 'Оба режима вперемешку' },
];

export interface SessionSettings {
  mode: CasesMode | 'mixed';
  count: number;
  cases: Case[]; // пусто = все
  rules: string[]; // пусто = все
  onlyExceptions: boolean;
}

export const DEFAULT_SETTINGS: SessionSettings = {
  mode: 'choose-form',
  count: 10,
  cases: [],
  rules: [],
  onlyExceptions: false,
};

export interface FormOption {
  form: string;
  case: Case;
  number: GNumber;
  variant?: FormVariant;
  correct: boolean;
}

interface BaseExercise {
  key: string;
  sentence: Sentence;
  slotIdx: number;
  slot: Slot;
  tags: Tag[];
}
export interface ChooseFormExercise extends BaseExercise {
  mode: 'choose-form';
  options: FormOption[];
}
export interface ChooseCaseExercise extends BaseExercise {
  mode: 'choose-case';
}
export type CasesExercise = ChooseFormExercise | ChooseCaseExercise;

type Rng = () => number;

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Все слоты, подходящие под фильтры. */
export function candidateSlots(sentences: Sentence[], s: Pick<SessionSettings, 'cases' | 'rules' | 'onlyExceptions'>) {
  const out: { sentence: Sentence; slotIdx: number }[] = [];
  for (const sentence of sentences) {
    sentence.slots.forEach((slot, slotIdx) => {
      if (s.cases.length && !s.cases.includes(slot.case)) return;
      if (s.rules.length && !s.rules.includes(slot.rule)) return;
      if (s.onlyExceptions && !slot.exception) return;
      out.push({ sentence, slotIdx });
    });
  }
  return out;
}

export function makeExercise(
  sentence: Sentence,
  slotIdx: number,
  mode: CasesMode,
  rng: Rng = Math.random,
): CasesExercise {
  const slot = sentence.slots[slotIdx];
  const base = {
    key: `${sentence.id}#${slotIdx}#${mode}#${Math.floor(rng() * 1e9)}`,
    sentence,
    slotIdx,
    slot,
    tags: [...slotTags(slot), `mode:${mode}`],
  };
  if (mode === 'choose-case') return { ...base, mode };
  const options: FormOption[] = shuffle(
    [
      { form: slot.answer, case: slot.case, number: slot.number, correct: true },
      ...slot.distractors.map((d) => ({ ...d, correct: false })),
    ],
    rng,
  );
  return { ...base, mode, options };
}

/** Собирает подход: случайные слоты без повторов, не больше settings.count. */
export function buildExercises(
  sentences: Sentence[],
  settings: SessionSettings,
  rng: Rng = Math.random,
): CasesExercise[] {
  const picked = shuffle(candidateSlots(sentences, settings), rng).slice(0, settings.count);
  return picked.map(({ sentence, slotIdx }) => {
    const mode: CasesMode =
      settings.mode === 'mixed' ? (rng() < 0.5 ? 'choose-form' : 'choose-case') : settings.mode;
    return makeExercise(sentence, slotIdx, mode, rng);
  });
}

/** Те же задания заново (для «Повторить ошибки»), с перемешанными вариантами. */
export function rebuildExercises(exs: CasesExercise[], rng: Rng = Math.random): CasesExercise[] {
  return shuffle(exs, rng).map((e) => makeExercise(e.sentence, e.slotIdx, e.mode, rng));
}

function draftBase(ex: CasesExercise) {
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

/** Слово-триггер без пометок в скобках: "na (куда?)" → "na". */
export function triggerBase(word: string): string {
  return word.replace(/\(.*?\)/g, '').trim();
}
