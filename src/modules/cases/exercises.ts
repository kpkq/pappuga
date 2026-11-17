import type { AttemptDraft } from '../../core/session/useSession';
import { DEFAULT_SMART, poolOf, smartNewQuota, type ItemState, type Pool, type SmartOptions } from '../../core/srs';
import type { Tag } from '../../core/types';
import { checkTyped, normalize } from './answer';
import { candidateAdjGroups, candidateCells, findCaseOfForm, makeAdjDeclineExercise, makeDeclineExercise } from './decline';
import { itemKey, skillOfMode } from './progress';
import { candidatePronounPrompts, makePronounExercise } from './pronounExercises';
import { slotTags } from './tags';
import type { AdjColumn, Adjective, Case, Distractor, FormVariant, GNumber, Lexeme, Pos, Pronoun, Sentence, Slot } from './types';

/** Режимы на основе предложений */
export type SentenceMode = 'choose-form' | 'choose-case' | 'type-form' | 'find-error';
export type CasesMode = SentenceMode | 'decline' | 'pronouns';

export const CASES_MODES: { id: CasesMode; title: string; hint: string }[] = [
  { id: 'choose-form', title: 'Выбери форму', hint: 'Вставь правильную форму слова из 4 вариантов' },
  { id: 'choose-case', title: 'Определи падеж', hint: 'Какой падеж у выделенного слова?' },
  { id: 'type-form', title: 'Впиши форму', hint: 'Напечатай форму слова в предложении сам' },
  { id: 'find-error', title: 'Найди ошибку', hint: 'Одно слово стоит в неверной форме — найди и исправь' },
  { id: 'decline', title: 'Просклоняй', hint: 'Слово без контекста → нужный падеж и число' },
  { id: 'pronouns', title: 'Местоимения', hint: 'Впиши форму местоимения: mu, jemu, niego…' },
];
export const ALL_MODES: CasesMode[] = CASES_MODES.map((m) => m.id);

export const isSentenceMode = (m: CasesMode): m is SentenceMode =>
  m === 'choose-form' || m === 'choose-case' || m === 'type-form' || m === 'find-error';

/** Какие задания брать: умный подбор по статусам или конкретная группа. */
export type PoolChoice = 'smart' | 'new' | 'errors' | 'due' | 'all';
export const POOL_CHOICES: { id: PoolChoice; title: string; hint: string }[] = [
  { id: 'smart', title: 'Умная', hint: 'Ошибки и повторения, но часть мест — новым (сколько — в настройках)' },
  { id: 'new', title: 'Новые', hint: 'Только то, что ещё не решал' },
  { id: 'errors', title: 'Ошибки', hint: 'Где последний ответ был неверным' },
  { id: 'due', title: 'Повторение', hint: 'Всё, что уже решал верно (сначала то, что давно не повторял)' },
  { id: 'all', title: 'Все', hint: 'Случайно из всех, без учёта прогресса' },
];

/**
 * Фильтры сужают набор: если выбраны правила — участвуют только режимы с предложениями;
 * «Только исключения» — без местоимений; части речи — см. modeAllowed.
 */
export interface SessionSettings {
  /** Выбранные режимы — подход собирается из всех выбранных вперемешку */
  modes: CasesMode[];
  count: number;
  pool: PoolChoice;
  cases: Case[]; // пусто = все
  rules: string[]; // пусто = все
  onlyExceptions: boolean;
  /** Части речи (слоты предложений, слова «Просклоняй»); пусто = все, включая числительные */
  pos: PosFilter[];
  /** Число: только ед., только мн. или все */
  number: NumberFilter;
  /** Закрепление в две фазы: сначала «Выбери форму», потом «Впиши форму» для тех же предложений */
  twoPhase: boolean;
  /** «Просклоняй»: только N самых частых существительных; 0 = все слова */
  topWords: number;
}

export const TOP_WORDS_FILTERS: { id: number; title: string }[] = [
  { id: 50, title: 'Топ-50' },
  { id: 100, title: 'Топ-100' },
  { id: 200, title: 'Топ-200' },
  { id: 0, title: 'Все' },
];

/** Части речи в фильтре подхода (числительные — только когда не выбрано ничего). */
export type PosFilter = Extract<Pos, 'noun' | 'adj' | 'pron'>;
export const POS_FILTERS: { id: PosFilter; title: string }[] = [
  { id: 'noun', title: 'Существительные' },
  { id: 'adj', title: 'Прилагательные' },
  { id: 'pron', title: 'Местоимения' },
];
/** Выбраны все части речи — то же, что «ничего не выбрано». */
export const normalizePos = (pos: readonly PosFilter[] | undefined): PosFilter[] =>
  !pos || POS_FILTERS.every((p) => pos.includes(p.id)) ? [] : POS_FILTERS.map((p) => p.id).filter((id) => pos.includes(id));
/** Входит ли часть речи в фильтр (пустой фильтр или все три — всё, включая числительные). */
export const posAllowed = (pos: readonly PosFilter[] | undefined, p: Pos) => {
  const n = normalizePos(pos);
  return !n.length || (n as readonly Pos[]).includes(p);
};

export type NumberFilter = 'all' | GNumber;
export const NUMBER_FILTERS: { id: NumberFilter; title: string }[] = [
  { id: 'all', title: 'Все' },
  { id: 'sg', title: 'Ед. ч.' },
  { id: 'pl', title: 'Мн. ч.' },
];

export const DEFAULT_SETTINGS: SessionSettings = {
  modes: ['choose-form'],
  count: 10,
  pool: 'smart',
  cases: [],
  rules: [],
  onlyExceptions: false,
  pos: [],
  number: 'all',
  twoPhase: false,
  topWords: 0,
};

/** В режиме «Две фазы» выбор режимов не участвует: подбор идёт по прогрессу ввода. */
export const effectiveSettings = (s: SessionSettings): SessionSettings =>
  s.twoPhase ? { ...s, modes: ['type-form'] } : s;

export interface ContentBank {
  sentences: Sentence[];
  lexemes: Lexeme[];
  pronouns: Pronoun[];
  /** Нет — «Просклоняй» без прилагательных (старые тесты, сохранённые подходы) */
  adjectives?: Adjective[];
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
export interface FindErrorExercise extends SentenceExerciseBase {
  mode: 'find-error';
  /** Неверная форма, подставленная в предложение вместо ответа */
  wrong: Distractor;
}
export interface DeclineExercise {
  mode: 'decline';
  key: string;
  itemId: string;
  /** Существительное; у задания на прилагательное — существительное-якорь, по которому виден род */
  lexeme: Lexeme;
  /** Задание на прилагательное: склоняется оно, а не lexeme */
  adjective?: Adjective;
  /** Столбец таблицы прилагательного (род и число) */
  column?: AdjColumn;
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
export type SentenceExercise = ChooseFormExercise | ChooseCaseExercise | TypeFormExercise | FindErrorExercise;
export type CasesExercise = SentenceExercise | DeclineExercise | PronounExercise;

export const isSentenceExercise = (e: CasesExercise): e is SentenceExercise =>
  e.mode === 'choose-form' || e.mode === 'choose-case' || e.mode === 'type-form' || e.mode === 'find-error';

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
  s: Pick<SessionSettings, 'cases' | 'rules' | 'onlyExceptions'> & { pos?: PosFilter[]; number?: NumberFilter },
) {
  const out: { sentence: Sentence; slotIdx: number }[] = [];
  for (const sentence of sentences) {
    sentence.slots.forEach((slot, slotIdx) => {
      if (s.cases.length && !s.cases.includes(slot.case)) return;
      if (s.number && s.number !== 'all' && slot.number !== s.number) return;
      if (s.rules.length && !s.rules.includes(slot.rule)) return;
      if (s.onlyExceptions && !slot.exception) return;
      if (!posAllowed(s.pos, slot.pos)) return;
      out.push({ sentence, slotIdx });
    });
  }
  return out;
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
  if (mode === 'find-error') {
    const wrong = slot.distractors[Math.floor(rng() * slot.distractors.length)];
    return { ...base, mode, wrong };
  }
  const options: FormOption[] = shuffle(
    [
      { form: slot.answer, case: slot.case, number: slot.number, correct: true },
      ...slot.distractors.map((d) => ({ ...d, correct: false })),
    ],
    rng,
  );
  return { ...base, mode, options };
}

/**
 * Кандидат в подход: ключ для статусов (навык + задание), само задание (item — чтобы одно и то же
 * предложение не попало в подход дважды разными режимами) и варианты, как его показать.
 * Режимы одного навыка (Выбери форму / Определи падеж) делят один ключ — режим выбирается случайно.
 */
interface Candidate {
  key: string;
  item: string;
  builds: ((rng: Rng) => CasesExercise)[];
}

/** Участвует ли режим при данных фильтрах. */
function modeAllowed(mode: CasesMode, s: SessionSettings): boolean {
  if (s.rules.length && !isSentenceMode(mode)) return false;
  if (s.onlyExceptions && mode === 'pronouns') return false;
  if (mode === 'pronouns' && !posAllowed(s.pos, 'pron')) return false;
  if (mode === 'decline' && !posAllowed(s.pos, 'noun') && !posAllowed(s.pos, 'adj')) return false;
  return true;
}

function candidates(bank: ContentBank, settings: SessionSettings): Candidate[] {
  const byKey = new Map<string, Candidate>();
  const add = (key: string, item: string, build: (rng: Rng) => CasesExercise) => {
    const c = byKey.get(key);
    if (c) c.builds.push(build);
    else byKey.set(key, { key, item, builds: [build] });
  };

  for (const mode of settings.modes) {
    if (!modeAllowed(mode, settings)) continue;
    const skill = skillOfMode(mode);
    if (mode === 'decline') {
      if (posAllowed(settings.pos, 'noun'))
        for (const c of candidateCells(bank.lexemes, settings)) {
          const itemId = `lexeme:${c.lexeme.lemma}:${c.number}:${c.case}`;
          add(itemKey(skill, itemId), itemId, (rng) => makeDeclineExercise(c, newKey(itemId, rng)));
        }
      if (posAllowed(settings.pos, 'adj'))
        for (const g of candidateAdjGroups(bank.adjectives ?? [], settings))
          add(itemKey(skill, g.itemId), g.itemId, (rng) => makeAdjDeclineExercise(g, bank.lexemes, rng, newKey(g.itemId, rng)));
    } else if (mode === 'pronouns') {
      for (const p of candidatePronounPrompts(bank.pronouns, settings)) {
        const ex = makePronounExercise(p, '');
        add(itemKey(skill, ex.itemId), ex.itemId, (rng) => ({ ...ex, key: newKey(ex.itemId, rng) }));
      }
    } else {
      for (const { sentence, slotIdx } of candidateSlots(bank.sentences, settings))
        add(itemKey(skill, sentence.id, slotIdx), `${sentence.id}#${slotIdx}`, (rng) =>
          makeExercise(sentence, slotIdx, mode, rng),
        );
    }
  }
  return [...byKey.values()];
}

export type StateMap = Map<string, ItemState>;

export interface PoolCounts {
  total: number;
  new: number;
  errors: number;
  due: number;
  rest: number;
  learning: number;
  known: number;
}

/** Сколько заданий в каждой группе — для экрана настройки и главной. */
export function poolCounts(bank: ContentBank, settings: SessionSettings, states: StateMap = new Map()): PoolCounts {
  const c: PoolCounts = { total: 0, new: 0, errors: 0, due: 0, rest: 0, learning: 0, known: 0 };
  for (const cand of candidates(bank, settings)) {
    const st = states.get(cand.key);
    c.total++;
    c[poolOf(st)]++;
    if (st?.status === 'learning') c.learning++;
    if (st?.status === 'known') c.known++;
  }
  return c;
}

/** Попадает ли задание в выбранную группу. «Повторение» — всё, что уже решено верно (с подошедшим сроком и без). */
function inPool(choice: PoolChoice, p: Pool): boolean {
  if (choice === 'smart' || choice === 'all') return true;
  if (choice === 'due') return p === 'due' || p === 'rest';
  return p === choice;
}

/** Сколько разных заданий (предложений / клеток) доступно под настройки с учётом группы. */
export function countAvailable(bank: ContentBank, s: SessionSettings, states: StateMap = new Map()): number {
  const items = new Set<string>();
  for (const c of candidates(bank, s)) if (inPool(s.pool, poolOf(states.get(c.key)))) items.add(c.item);
  return items.size;
}

export { SMART_NEW_QUOTA } from '../../core/srs';

/** Первые n разных заданий (одно предложение может прийти несколькими режимами). */
function firstItems(list: Candidate[], n: number): Candidate[] {
  if (!Number.isFinite(n)) return list;
  const items = new Set<string>();
  return list.filter((c) => {
    if (items.has(c.item)) return true;
    if (items.size >= n) return false;
    items.add(c.item);
    return true;
  });
}

/**
 * Подбор: «Умная» — до smart.newQuota новых (квота из настроек), остальные места — ошибки → на повторение →
 * новые → остальные (давно не виденные раньше); новых за подход не больше smart.newLeft (лимит в день).
 * Затем перемешивает выбранное. Остальные группы — только свои задания.
 */
export function buildExercises(
  bank: ContentBank,
  settings: SessionSettings,
  rng: Rng = Math.random,
  states: StateMap = new Map(),
  smart: SmartOptions = DEFAULT_SMART,
): CasesExercise[] {
  const cands = candidates(bank, settings);
  const pool = settings.pool ?? 'smart';
  let picked: Candidate[];
  let reserved: Candidate[] = []; // идут первыми, до квоты
  if (pool === 'all') picked = shuffle(cands, rng);
  else {
    const groups: Record<Pool, Candidate[]> = { errors: [], due: [], new: [], rest: [] };
    for (const c of cands) groups[poolOf(states.get(c.key))].push(c);
    // Когда предложение видели последний раз — по любому навыку (выбор и ввод — одно предложение).
    const lastSeen = new Map<string, number>();
    for (const c of cands) {
      const ts = states.get(c.key)?.lastTs ?? 0;
      if (ts > (lastSeen.get(c.item) ?? 0)) lastSeen.set(c.item, ts);
    }
    // Остальные — от давно не виденных к недавним. Не по сроку: только что решённое получает срок
    // «завтра» — ближайший — и иначе попадало бы в следующий же подход.
    const rest = [...groups.rest].sort((a, b) => (lastSeen.get(a.item) ?? 0) - (lastSeen.get(b.item) ?? 0));
    if (pool === 'smart') {
      const fresh = firstItems(shuffle(groups.new, rng), smart.newLeft);
      reserved = fresh;
      picked = [...shuffle(groups.errors, rng), ...shuffle(groups.due, rng), ...fresh, ...rest];
    }
    // «Повторение»: всё решённое верно — сначала то, у чего подошёл срок, потом остальное (давно не виденное раньше)
    else if (pool === 'due') picked = [...shuffle(groups.due, rng), ...rest];
    else picked = shuffle(groups[pool], rng);
  }
  // одно предложение — один раз за подход, даже если выбрано несколько режимов
  const seen = new Set<string>();
  const chosen: Candidate[] = [];
  const take = (list: Candidate[], limit: number) => {
    for (const c of list) {
      if (chosen.length >= limit) break;
      if (seen.has(c.item)) continue;
      seen.add(c.item);
      chosen.push(c);
    }
  };
  take(reserved, smartNewQuota(settings.count, smart.newQuota));
  take(picked, settings.count);
  return shuffle(chosen, rng).map((c) => c.builds[Math.floor(rng() * c.builds.length)](rng));
}

/**
 * «Две фазы»: N предложений сначала в «Выбери форму», затем те же — в «Впиши форму»
 * (в другом порядке). Предложения подбираются по прогрессу во вводе — цель закрепления.
 */
export function buildTwoPhase(
  bank: ContentBank,
  settings: SessionSettings,
  rng: Rng = Math.random,
  states: StateMap = new Map(),
  smart: SmartOptions = DEFAULT_SMART,
): { exercises: SentenceExercise[]; phaseSize: number } {
  const picked = buildExercises(bank, effectiveSettings(settings), rng, states, smart) as SentenceExercise[];
  const phase1 = picked.map((e) => makeExercise(e.sentence, e.slotIdx, 'choose-form', rng));
  const phase2 = shuffle(picked, rng).map((e) => makeExercise(e.sentence, e.slotIdx, 'type-form', rng));
  return { exercises: [...phase1, ...phase2], phaseSize: picked.length };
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

/** Падеж введённой формы: по дистракторам предложения, затем по таблице слова из словаря. */
function caseOfTyped(slot: Slot, given: string, lexemes: Lexeme[]): Case | undefined {
  const g = normalize(given);
  const fromDistractor = slot.distractors.find((d) => normalize(d.form) === g)?.case;
  if (fromDistractor) return fromDistractor;
  const lx = lexemes.find((l) => l.lemma === slot.lemma);
  return lx ? findCaseOfForm(lx, given, slot.number, slot.case) : undefined;
}

/** «Впиши форму»: точная проверка с учётом диакритики. */
export function gradeTypeForm(ex: TypeFormExercise, given: string, lexemes: Lexeme[] = []): AttemptDraft {
  const { correct, diacriticOnly } = checkTyped([ex.slot.answer], given);
  return {
    ...draftBase(ex),
    correct,
    expected: ex.slot.answer,
    given: given.trim(),
    givenCategory: correct ? ex.slot.case : caseOfTyped(ex.slot, given, lexemes),
    diacriticOnly: diacriticOnly || undefined,
  };
}

/**
 * «Найди ошибку»: верно, только если найдено нужное слово И исправлено правильно.
 * Тег error-found / error-missed позволяет отдельно смотреть, находишь ли ты ошибку.
 */
export function gradeFindError(
  ex: FindErrorExercise,
  r: { found: boolean; clicked: string; typed?: string },
  lexemes: Lexeme[] = [],
): AttemptDraft {
  if (!r.found)
    return {
      ...draftBase(ex),
      tags: [...ex.tags, 'error-missed'],
      correct: false,
      expected: ex.slot.answer,
      given: r.clicked,
    };
  const typed = r.typed ?? '';
  const { correct, diacriticOnly } = checkTyped([ex.slot.answer], typed);
  return {
    ...draftBase(ex),
    tags: [...ex.tags, 'error-found'],
    correct,
    expected: ex.slot.answer,
    given: typed.trim(),
    givenCategory: correct ? ex.slot.case : caseOfTyped(ex.slot, typed, lexemes),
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
  if (ex.adjective) return `${ex.adjective.lemma} (${ex.lexeme.lemma})`;
  return `${ex.lexeme.lemma}`;
}
