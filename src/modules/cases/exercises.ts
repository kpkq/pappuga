import type { AttemptDraft } from '../../core/session/useSession';
import {
  DEFAULT_SMART,
  hadRecentError,
  poolOf,
  smartNewQuota,
  type ItemState,
  type Pool,
  type SmartOptions,
} from '../../core/srs';
import type { Tag } from '../../core/types';
import { checkTyped, normalize, type FormContext } from './answer';
import {
  adjFormContext,
  candidateAdjGroups,
  candidateCells,
  findAdjCaseOfForm,
  findCaseOfForm,
  isAdjAgreementError,
  isOtherNumberForm,
  lexemeFormContext,
  makeAdjDeclineExercise,
  makeDeclineExercise,
} from './decline';
import {
  hardOrder,
  hardWordCount,
  hasHardWord,
  NO_WORDS,
  recoveredPicks,
  taskPriority,
  type WordSets,
} from '../../core/hardWords';
import { itemKey, skillOfMode } from './progress';
import { candidatePronounPrompts, makePronounExercise } from './pronounExercises';
import { slotTags } from './tags';
import { adjColumn } from './types';
import type { AdjColumn, Adjective, Case, Distractor, FormVariant, Gender, GNumber, Lexeme, Pos, Pronoun, Sentence, Slot } from './types';
import { t } from '../../core/i18n';
import { confusionOf } from './confusions';

/** Режимы на основе предложений */
export type SentenceMode = 'choose-form' | 'choose-case' | 'type-form' | 'find-error';
export type CasesMode = SentenceMode | 'decline' | 'pronouns';

/** extra — режим показан в свёрнутой секции «Дополнительные режимы» формы подхода (SPEC §6) */
export const CASES_MODES: { id: CasesMode; title: string; hint: string; extra?: boolean }[] = [
  { id: 'choose-form', extra: true, get title() { return t({ ru: 'Выбери форму', pl: 'Wybierz formę' }); }, get hint() { return t({ ru: 'Вставь правильную форму слова из 4 вариантов', pl: 'Wstaw właściwą formę słowa z 4 wariantów' }); } },
  { id: 'choose-case', get title() { return t({ ru: 'Определи падеж', pl: 'Rozpoznaj przypadek' }); }, get hint() { return t({ ru: 'Какой падеж у выделенного слова?', pl: 'W jakim przypadku jest wyróżnione słowo?' }); } },
  { id: 'type-form', get title() { return t({ ru: 'Впиши форму', pl: 'Wpisz formę' }); }, get hint() { return t({ ru: 'Напечатай форму слова в предложении сам', pl: 'Sam wpisz formę słowa w zdaniu' }); } },
  { id: 'find-error', extra: true, get title() { return t({ ru: 'Найди ошибку', pl: 'Znajdź błąd' }); }, get hint() { return t({ ru: 'Одно слово стоит в неверной форме — найди и исправь', pl: 'Jedno słowo ma złą formę — znajdź je i popraw' }); } },
  { id: 'decline', extra: true, get title() { return t({ ru: 'Просклоняй', pl: 'Odmień' }); }, get hint() { return t({ ru: 'Слово без контекста → нужный падеж и число', pl: 'Słowo bez kontekstu → właściwy przypadek i liczba' }); } },
  { id: 'pronouns', get title() { return t({ ru: 'Местоимения', pl: 'Zaimki' }); }, get hint() { return t({ ru: 'Впиши форму местоимения: mu, jemu, niego…', pl: 'Wpisz formę zaimka: mu, jemu, niego…' }); } },
];
export const ALL_MODES: CasesMode[] = CASES_MODES.map((m) => m.id);
/** Видимые режимы: основные и дополнительные (свёрнутые). Если основные все скрыты в настройках, дополнительные показываем открыто. */
export function splitModes(visible: readonly CasesMode[]): { main: CasesMode[]; extra: CasesMode[] } {
  const shown = CASES_MODES.filter((m) => visible.includes(m.id));
  const main = shown.filter((m) => !m.extra).map((m) => m.id);
  return main.length ? { main, extra: shown.filter((m) => m.extra).map((m) => m.id) } : { main: shown.map((m) => m.id), extra: [] };
}
/** Режим, когда выбирать не из чего: по умолчанию, а если он скрыт в настройках — первый основной. */
export const fallbackMode = (visible: readonly CasesMode[]): CasesMode =>
  visible.includes(DEFAULT_SETTINGS.modes[0]) ? DEFAULT_SETTINGS.modes[0] : splitModes(visible).main[0];

export const isSentenceMode = (m: CasesMode): m is SentenceMode =>
  m === 'choose-form' || m === 'choose-case' || m === 'type-form' || m === 'find-error';

/** Какие задания брать: умный подбор по статусам или конкретная группа. */
export type PoolChoice = 'smart' | 'new' | 'errors' | 'due' | 'hard' | 'all';
export const POOL_CHOICES: { id: PoolChoice; title: string; hint: string }[] = [
  { id: 'smart', get title() { return t({ ru: 'Умная', pl: 'Inteligentna' }); }, get hint() { return t({ ru: 'Ошибки и повторения, но часть мест — новым (сколько — в настройках)', pl: 'Błędy i powtórki, ale część miejsc dla nowych (ile — w ustawieniach)' }); } },
  { id: 'new', get title() { return t({ ru: 'Новые', pl: 'Nowe' }); }, get hint() { return t({ ru: 'Только то, что ещё не решал', pl: 'Tylko to, czego jeszcze nie rozwiązywałeś' }); } },
  { id: 'errors', get title() { return t({ ru: 'Ошибки', pl: 'Błędy' }); }, get hint() { return t({ ru: 'Где ошибался сегодня — даже если потом исправил, и неисправленные с прошлых дней (они первыми)', pl: 'Gdzie był błąd dzisiaj — nawet jeśli potem poprawiony — i niepoprawione z wcześniejszych dni (one najpierw)' }); } },
  { id: 'due', get title() { return t({ ru: 'Повторение', pl: 'Powtórka' }); }, get hint() { return t({ ru: 'Всё, что уже решал верно (сначала то, что давно не повторял)', pl: 'Wszystko, co już rozwiązałeś poprawnie (najpierw to, czego dawno nie powtarzałeś)' }); } },
  { id: 'hard', get title() { return t({ ru: 'Трудные слова', pl: 'Trudne słowa' }); }, get hint() { return t({ ru: 'Слова, где ты ошибался, пока не ответишь на них верно в 3 разных дня: сначала где ошибок больше; засчитанные сегодня — в конце', pl: 'Słowa z błędem, dopóki nie odpowiesz poprawnie w 3 różne dni: najpierw te z większą liczbą błędów; zaliczone dziś — na końcu' }); } },
  { id: 'all', get title() { return t({ ru: 'Все', pl: 'Wszystkie' }); }, get hint() { return t({ ru: 'Случайно из всех, без учёта прогресса', pl: 'Losowo ze wszystkich, bez względu na postępy' }); } },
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
  /**
   * Чип «Словосочетания»: только пары «прилагательное + существительное» одним заданием;
   * при нём `pos` не учитывается. Нет в старых сохранённых настройках.
   */
  pairsOnly?: boolean;
  /** Число: только ед., только мн. или все */
  number: NumberFilter;
  /** Закрепление в две фазы: сначала «Выбери форму», потом «Впиши форму» для тех же предложений */
  twoPhase: boolean;
  /** «Просклоняй»: только N самых частых существительных; 0 = все слова */
  topWords: number;
}

export const TOP_WORDS_FILTERS: { id: number; title: string }[] = [
  { id: 50, get title() { return t({ ru: 'Топ-50', pl: 'Top 50' }); } },
  { id: 100, get title() { return t({ ru: 'Топ-100', pl: 'Top 100' }); } },
  { id: 200, get title() { return t({ ru: 'Топ-200', pl: 'Top 200' }); } },
  { id: 0, get title() { return t({ ru: 'Все', pl: 'Wszystkie' }); } },
];

/** Части речи в фильтре подхода (числительные — только когда не выбрано ничего). */
export type PosFilter = Extract<Pos, 'noun' | 'adj' | 'pron'>;
export const POS_FILTERS: { id: PosFilter; title: string }[] = [
  { id: 'noun', get title() { return t({ ru: 'Существительные', pl: 'Rzeczowniki' }); } },
  { id: 'adj', get title() { return t({ ru: 'Прилагательные', pl: 'Przymiotniki' }); } },
  { id: 'pron', get title() { return t({ ru: 'Местоимения', pl: 'Zaimki' }); } },
];
/** Выбраны все части речи — то же, что «ничего не выбрано». */
export const normalizePos = (pos: readonly PosFilter[] | undefined): PosFilter[] =>
  !pos || POS_FILTERS.every((p) => pos.includes(p.id)) ? [] : POS_FILTERS.map((p) => p.id).filter((id) => pos.includes(id));
/** Входит ли часть речи в фильтр (пустой фильтр или все три — всё, включая числительные). */
export const posAllowed = (pos: readonly PosFilter[] | undefined, p: Pos) => {
  const n = normalizePos(pos);
  return !n.length || (n as readonly Pos[]).includes(p);
};

/** Четвёртый чип частей речи — «Словосочетания»: взаимоисключающий с остальными. */
export const PAIRS_FILTER = { id: 'pairs', get title() { return t({ ru: 'Словосочетания (прил. + сущ.)', pl: 'Związki (przym. + rzecz.)' }); } } as const;
/**
 * Выбраны ли «Словосочетания»: только пары «прилагательное + существительное»
 * (предложения без прилагательного, местоимения и «Просклоняй» отдельного существительного не идут).
 */
export const pairsOnlyOn = (s: Pick<SessionSettings, 'pairsOnly'>) => !!s.pairsOnly;

export type NumberFilter = 'all' | GNumber;
export const NUMBER_FILTERS: { id: NumberFilter; title: string }[] = [
  { id: 'all', get title() { return t({ ru: 'Все', pl: 'Wszystkie' }); } },
  { id: 'sg', get title() { return t({ ru: 'Ед. ч.', pl: 'L. poj.' }); } },
  { id: 'pl', get title() { return t({ ru: 'Мн. ч.', pl: 'L. mn.' }); } },
];

export const DEFAULT_SETTINGS: SessionSettings = {
  modes: ['type-form'],
  count: 10,
  pool: 'smart',
  cases: [],
  rules: [],
  onlyExceptions: false,
  pos: [],
  pairsOnly: false,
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
  /** Прилагательное другого рода (ошибка согласования) */
  gender?: Gender;
  correct: boolean;
}

/** Второе слово парного задания (прилагательное при существительном): свой слот, свои теги. */
export interface PairPart {
  slotIdx: number;
  slot: Slot;
  tags: Tag[];
}

interface SentenceExerciseBase {
  key: string;
  sentence: Sentence;
  slotIdx: number;
  slot: Slot;
  tags: Tag[];
  /**
   * Парное задание: прилагательное и существительное — оба пропуски (slot — существительное,
   * pair — прилагательное). Ответ пишет две попытки — по каждому слову.
   */
  pair?: PairPart;
}

/** Вариант «Выбери форму» для пары: словосочетание целиком, каждое слово — верное или нет. */
export interface PairOption {
  noun: FormOption;
  adj: FormOption;
}

export interface ChooseFormExercise extends SentenceExerciseBase {
  mode: 'choose-form';
  /** У парного задания пусто — варианты в pairOptions */
  options: FormOption[];
  pairOptions?: PairOption[];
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
  /** Пара «прилагательное + существительное»: склоняются оба слова, lexeme — вторая часть ответа */
  phrase?: { itemId: string; accepted: string[]; tags: Tag[] };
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

/** Пара слотов предложения: прилагательное, согласованное с существительным nounIdx. */
export const adjSlotFor = (sentence: Sentence, nounIdx: number): number =>
  sentence.slots.findIndex((s) => s.pos === 'adj' && s.agreesWith === nounIdx);

const formOf = (s: { answer: string; case: Case; number: GNumber }): FormOption => ({
  form: s.answer,
  case: s.case,
  number: s.number,
  correct: true,
});
const wrongOf = (d: Distractor): FormOption => ({ ...d, correct: false });

/** Парное задание: существительное nounIdx и его прилагательное adjIdx — оба пропуски. */
export function makePairExercise(
  sentence: Sentence,
  nounIdx: number,
  adjIdx: number,
  mode: 'choose-form' | 'type-form',
  rng: Rng = Math.random,
): ChooseFormExercise | TypeFormExercise {
  const slot = sentence.slots[nounIdx];
  const adj = sentence.slots[adjIdx];
  const base = {
    key: newKey(`${sentence.id}#${nounIdx}+${adjIdx}#${mode}`, rng),
    sentence,
    slotIdx: nounIdx,
    slot,
    tags: [...slotTags(slot), `mode:${mode}`],
    pair: { slotIdx: adjIdx, slot: adj, tags: [...slotTags(adj), `mode:${mode}`] },
  };
  if (mode === 'type-form') return { ...base, mode };
  // варианты: верное; прилагательное другого рода; неверное существительное; оба в другом падеже
  const agree = adj.distractors.find((d) => d.gender !== undefined && d.case === adj.case);
  const adjCase = adj.distractors.filter((d) => d !== agree);
  const opts: PairOption[] = [{ noun: formOf(slot), adj: formOf(adj) }];
  if (agree) opts.push({ noun: formOf(slot), adj: wrongOf(agree) });
  opts.push({ noun: wrongOf(slot.distractors[0]), adj: formOf(adj) });
  for (const d of adjCase) {
    const n = slot.distractors.find((x) => x.case === d.case && x.number === d.number) ?? slot.distractors[1];
    opts.push({ noun: wrongOf(n), adj: wrongOf(d) });
  }
  for (const n of slot.distractors) opts.push({ noun: wrongOf(n), adj: wrongOf(adjCase[0] ?? adj.distractors[0]) });
  const seen = new Set<string>();
  const unique = opts.filter((o) => {
    const k = `${o.adj.form} ${o.noun.form}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { ...base, mode, options: [], pairOptions: shuffle(unique.slice(0, 4), rng) };
}

/** Порядок слов пары в предложении: прилагательное перед существительным или после. */
export const pairOrder = (ex: SentenceExercise): ('noun' | 'adj')[] => {
  if (!ex.pair) return ['noun'];
  const t = ex.sentence.text;
  return t.indexOf(`{${ex.pair.slotIdx}}`) < t.indexOf(`{${ex.slotIdx}}`) ? ['adj', 'noun'] : ['noun', 'adj'];
};

/**
 * Кандидат в подход: ключ для статусов (навык + задание), само задание (item — чтобы одно и то же
 * предложение не попало в подход дважды разными режимами) и варианты, как его показать.
 * Режимы одного навыка (Выбери форму / Определи падеж) делят один ключ — режим выбирается случайно.
 */
interface Candidate {
  key: string;
  /** Ключи остальных слов парного задания — группа по прогрессу берётся худшая */
  extraKeys?: string[];
  item: string;
  /** Что не повторяется в подходе: предложение целиком (в нём может быть два слота), иначе — само задание */
  group: string;
  builds: ((rng: Rng) => CasesExercise)[];
  /** Слова задания (у пары — оба): для «Трудных слов» */
  lemmas: string[];
  /** Вид задания: при нескольких режимах подход делится между видами поровну по режимам */
  kind: CandidateKind;
  /** Сторона набора «Частая путаница» (confusions.ts); нет — набор не выбран */
  side?: number;
}

type CandidateKind = 'sentence' | 'decline' | 'pronouns';
const kindOfMode = (m: CasesMode): CandidateKind => (m === 'decline' || m === 'pronouns' ? m : 'sentence');

/** Участвует ли режим при данных фильтрах. */
function modeAllowed(mode: CasesMode, s: SessionSettings): boolean {
  if (s.rules.length && !isSentenceMode(mode)) return false;
  if (s.onlyExceptions && mode === 'pronouns') return false;
  if (mode === 'pronouns' && (!posAllowed(s.pos, 'pron') || pairsOnlyOn(s))) return false;
  if (mode === 'decline' && !posAllowed(s.pos, 'noun') && !posAllowed(s.pos, 'adj')) return false;
  return true;
}

function candidates(bank: ContentBank, given: SessionSettings): Candidate[] {
  const confusion = confusionOf(given.rules);
  const onlyPairs = pairsOnlyOn(given);
  // «Словосочетания» — оба слова пары, остальные чипы не учитываются
  const settings: SessionSettings = onlyPairs ? { ...given, pos: ['noun', 'adj'] } : given;
  const byKey = new Map<string, Candidate>();
  const add = (
    key: string,
    item: string,
    build: (rng: Rng) => CasesExercise,
    lemmas: string[],
    group = item,
    extraKeys?: string[],
    kind: CandidateKind = 'sentence',
    side?: number,
  ) => {
    const c = byKey.get(key);
    if (c) {
      c.builds.push(build);
      if (extraKeys) c.extraKeys = [...new Set([...(c.extraKeys ?? []), ...extraKeys])];
      c.lemmas = [...new Set([...c.lemmas, ...lemmas])];
    } else byKey.set(key, { key, item, group, builds: [build], lemmas, kind, ...(extraKeys ? { extraKeys } : {}), ...(side === undefined ? {} : { side }) });
  };
  // выбраны и существительные, и прилагательные — пара из предложения становится одним заданием
  const pairs = posAllowed(settings.pos, 'noun') && posAllowed(settings.pos, 'adj');

  for (const mode of settings.modes) {
    if (!modeAllowed(mode, settings)) continue;
    const skill = skillOfMode(mode);
    if (mode === 'decline') {
      if (posAllowed(settings.pos, 'noun') && !onlyPairs)
        for (const c of candidateCells(bank.lexemes, settings)) {
          const itemId = `lexeme:${c.lexeme.lemma}:${c.number}:${c.case}`;
          add(itemKey(skill, itemId), itemId, (rng) => makeDeclineExercise(c, newKey(itemId, rng)), [c.lexeme.lemma], itemId, undefined, 'decline');
        }
      if (posAllowed(settings.pos, 'adj'))
        for (const g of candidateAdjGroups(bank.adjectives ?? [], settings))
          add(
            itemKey(skill, g.itemId),
            g.itemId,
            (rng) => makeAdjDeclineExercise(g, bank.lexemes, rng, newKey(g.itemId, rng), pairs),
            [g.adjective.lemma],
            g.itemId,
            undefined,
            'decline',
          );
    } else if (mode === 'pronouns') {
      for (const p of candidatePronounPrompts(bank.pronouns, settings)) {
        const ex = makePronounExercise(p, '');
        add(itemKey(skill, ex.itemId), ex.itemId, (rng) => ({ ...ex, key: newKey(ex.itemId, rng) }), [p.pronoun.lemma], ex.itemId, undefined, 'pronouns');
      }
    } else {
      for (const { sentence, slotIdx } of candidateSlots(bank.sentences, settings)) {
        const slot = sentence.slots[slotIdx];
        // при паре прилагательное идёт вместе со своим существительным
        if (pairs && slot.pos === 'adj' && slot.agreesWith !== undefined) continue;
        const adjIdx = pairs && slot.pos === 'noun' ? adjSlotFor(sentence, slotIdx) : -1;
        const key = itemKey(skill, sentence.id, slotIdx);
        const item = `${sentence.id}#${slotIdx}`;
        const side = confusion?.sideOf(slot);
        if (adjIdx < 0) {
          if (onlyPairs) continue;
          add(key, item, (rng) => makeExercise(sentence, slotIdx, mode, rng), [slot.lemma], sentence.id, undefined, 'sentence', side);
          continue;
        }
        const extra = [itemKey(skill, sentence.id, adjIdx)];
        const both = [slot.lemma, sentence.slots[adjIdx].lemma];
        if (mode === 'choose-form' || mode === 'type-form')
          add(key, item, (rng) => makePairExercise(sentence, slotIdx, adjIdx, mode, rng), both, sentence.id, extra, 'sentence', side);
        else if (mode === 'find-error')
          // ошибка — в одном из двух слов
          add(key, item, (rng) => makeExercise(sentence, rng() < 0.5 ? slotIdx : adjIdx, mode, rng), both, sentence.id, extra, 'sentence', side);
        // «Определи падеж»: у пары падеж один — спрашиваем по существительному
        else add(key, item, (rng) => makeExercise(sentence, slotIdx, mode, rng), [slot.lemma], sentence.id, undefined, 'sentence', side);
      }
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

const POOL_RANK: Record<Pool, number> = { errors: 0, due: 1, new: 2, rest: 3 };
/** Состояние кандидата: у парного — худшее из двух слов (ошибка у любого → «Ошибки»). */
function candState(c: Pick<Candidate, 'key' | 'extraKeys'>, states: StateMap): ItemState | undefined {
  let best = states.get(c.key);
  for (const k of c.extraKeys ?? []) {
    const st = states.get(k);
    if (POOL_RANK[poolOf(st)] < POOL_RANK[poolOf(best)]) best = st;
  }
  return best;
}

/** Задание для уровней памяти: ключ статуса и ключи остальных слов пары. */
export type Task = Pick<Candidate, 'key' | 'extraKeys'>;

/**
 * Наборы заданий для «Уровней памяти» (SPEC §11). Режимы одного навыка делят статус, поэтому
 * набор — это режимы одного навыка: выбор; ввод в предложениях; таблицы (клеток склонения
 * в разы больше, чем предложений, — отдельно, чтобы не заслоняли предложения).
 */
export type TaskSet = 'choice' | 'typing' | 'tables';
export const TASK_SET_MODES: Record<TaskSet, CasesMode[]> = {
  choice: ['choose-form', 'choose-case'],
  typing: ['type-form', 'find-error'],
  tables: ['decline', 'pronouns'],
};

/** Все задания набора без фильтров; пара «прилагательное + существительное» — одно задание. */
export const tasksOf = (bank: ContentBank, set: TaskSet): Task[] =>
  candidates(bank, { ...DEFAULT_SETTINGS, modes: TASK_SET_MODES[set] });

/** Статус задания: у парного — худший из двух слов. */
export const taskState = (task: Task, states: StateMap): ItemState | undefined => candState(task, states);

/** Группа «Ошибки»: ошибался недавно по любому слову задания (у пары — по любому из двух). */
const recentError = (c: Pick<Candidate, 'key' | 'extraKeys'>, states: StateMap, now: number) =>
  [c.key, ...(c.extraKeys ?? [])].some((k) => hadRecentError(states.get(k), now));

/**
 * Сколько заданий в каждой группе — для экрана настройки и главной. «Ошибки» — недавние ошибки
 * (hadRecentError), такие задания в «изучается» / «выучено» / «на повторение» не считаются.
 */
export function poolCounts(
  bank: ContentBank,
  settings: SessionSettings,
  states: StateMap = new Map(),
  now: number = Date.now(),
): PoolCounts {
  const c: PoolCounts = { total: 0, new: 0, errors: 0, due: 0, rest: 0, learning: 0, known: 0 };
  for (const cand of candidates(bank, settings)) {
    const st = candState(cand, states);
    c.total++;
    if (recentError(cand, states, now)) {
      c.errors++;
      continue;
    }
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
export function countAvailable(
  bank: ContentBank,
  s: SessionSettings,
  states: StateMap = new Map(),
  words: WordSets = NO_WORDS,
  now: number = Date.now(),
): number {
  const items = new Set<string>();
  for (const c of candidates(bank, s)) {
    const ok =
      s.pool === 'hard'
        ? hasHardWord(c.lemmas, words.hard)
        : s.pool === 'errors'
          ? recentError(c, states, now)
          : inPool(s.pool, poolOf(candState(c, states)));
    if (ok) items.add(c.item);
  }
  return items.size;
}

/** Трудные слова в заданиях под режимы и фильтры (всего и не засчитанных сегодня) — для кнопки и плашки. */
export const hardWordsAvailable = (bank: ContentBank, s: SessionSettings, words: WordSets) =>
  hardWordCount(candidates(bank, effectiveSettings(s)), (c) => c.lemmas, words.hard);

/**
 * Режимы вне выбранных, где ждут не засчитанные сегодня трудные слова, которых нет в выбранных:
 * подсказка «включи режим» (SPEC §8). Сам подбор режимы не меняет — как и у остальных групп.
 */
export function hardWordsElsewhere(
  bank: ContentBank,
  s: SessionSettings,
  words: WordSets,
  modes: CasesMode[],
): { mode: CasesMode; words: number }[] {
  const eff = effectiveSettings(s);
  const here = new Set(candidates(bank, eff).flatMap((c) => c.lemmas));
  return modes
    .filter((m) => !eff.modes.includes(m))
    .map((m) => {
      const ws = new Set<string>();
      for (const c of candidates(bank, { ...s, twoPhase: false, modes: [m] }))
        for (const l of c.lemmas) if (!here.has(l) && words.hard.get(l)?.doneToday === false) ws.add(l);
      return { mode: m, words: ws.size };
    })
    .filter((x) => x.words > 0);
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
  words: WordSets = NO_WORDS,
  now: number = Date.now(),
): CasesExercise[] {
  const cands = candidates(bank, settings);
  const pool = settings.pool ?? 'smart';
  let picked: Candidate[];
  let reserved: Candidate[] = []; // идут первыми, до квоты
  if (pool === 'all') picked = shuffle(cands, rng);
  // «Трудные слова»: по кругу слов от самых трудных; отбор ниже берёт по порядку, потом перемешивает
  // внутри слова — сначала задания, где ошибся (SPEC §8)
  else if (pool === 'hard')
    picked = hardOrder(cands, (c) => c.lemmas, words.hard, rng, (c) =>
      Math.min(...[c.key, ...(c.extraKeys ?? [])].map((k) => taskPriority(states.get(k)))),
    );
  else {
    const groups: Record<Pool, Candidate[]> = { errors: [], due: [], new: [], rest: [] };
    for (const c of cands) groups[poolOf(candState(c, states))].push(c);
    // Когда предложение видели последний раз — по любому навыку (выбор и ввод — одно предложение).
    const lastSeen = new Map<string, number>();
    for (const c of cands) {
      const ts = Math.max(...[c.key, ...(c.extraKeys ?? [])].map((k) => states.get(k)?.lastTs ?? 0));
      if (ts > (lastSeen.get(c.item) ?? 0)) lastSeen.set(c.item, ts);
    }
    // Остальные — от давно не виденных к недавним. Не по сроку: только что решённое получает срок
    // «завтра» — ближайший — и иначе попадало бы в следующий же подход.
    const rest = [...groups.rest].sort((a, b) => (lastSeen.get(a.item) ?? 0) - (lastSeen.get(b.item) ?? 0));
    if (pool === 'smart') {
      const fresh = firstItems(shuffle(groups.new, rng), smart.newLeft);
      reserved = fresh;
      const due = shuffle(groups.due, rng);
      // недавно вышедшие из трудных слова — до RECOVERED_SLOTS мест сразу после ошибок (SPEC §8)
      const boost = recoveredPicks([...due, ...rest], (c) => c.lemmas, words.recovered);
      picked = [...shuffle(groups.errors, rng), ...boost, ...due, ...fresh, ...rest];
    }
    // «Повторение»: всё решённое верно — сначала то, у чего подошёл срок, потом остальное (давно не виденное раньше)
    else if (pool === 'due') picked = [...shuffle(groups.due, rng), ...rest];
    // «Ошибки»: сначала неисправленные (последний ответ неверный), потом исправленные за последние дни
    else if (pool === 'errors')
      picked = [
        ...shuffle(groups.errors, rng),
        ...shuffle(
          cands.filter((c) => poolOf(candState(c, states)) !== 'errors' && recentError(c, states, now)),
          rng,
        ),
      ];
    else picked = shuffle(groups[pool], rng);
  }
  // одно предложение — один раз за подход, даже если выбрано несколько режимов или в нём два слота
  const seen = new Set<string>();
  const chosen: Candidate[] = [];
  // Несколько видов заданий — каждому доля по числу его режимов: клеток «Просклоняй» в разы больше,
  // чем предложений, и без квоты они вытесняли бы остальные режимы. Недобор добирается без квот.
  const quota = kindQuotas(cands, settings, settings.count);
  const perKind = new Map<CandidateKind, number>();
  // «Частая путаница»: стороны набора — поровну (SPEC §6); недобор одной добирается из других
  const sides = new Set(cands.flatMap((c) => (c.side === undefined ? [] : [c.side])));
  const sideQuota = sides.size > 1 ? Math.ceil(settings.count / sides.size) : Infinity;
  const perSide = new Map<number, number>();
  const take = (list: Candidate[], limit: number, capped: boolean) => {
    for (const c of list) {
      if (chosen.length >= limit) break;
      if (seen.has(c.group)) continue;
      if (capped && (perKind.get(c.kind) ?? 0) >= (quota.get(c.kind) ?? Infinity)) continue;
      if (capped && c.side !== undefined && (perSide.get(c.side) ?? 0) >= sideQuota) continue;
      seen.add(c.group);
      chosen.push(c);
      perKind.set(c.kind, (perKind.get(c.kind) ?? 0) + 1);
      if (c.side !== undefined) perSide.set(c.side, (perSide.get(c.side) ?? 0) + 1);
    }
  };
  take(reserved, smartNewQuota(settings.count, smart.newQuota), true);
  take(picked, settings.count, true);
  take(picked, settings.count, false);
  return shuffle(chosen, rng).map((c) => c.builds[Math.floor(rng() * c.builds.length)](rng));
}

/** Квоты видов заданий в подходе: доля вида = его режимы / все выбранные режимы (по видам, что есть в кандидатах). */
function kindQuotas(cands: Candidate[], settings: SessionSettings, count: number): Map<CandidateKind, number> {
  const present = new Set(cands.map((c) => c.kind));
  const weight = new Map<CandidateKind, number>();
  for (const m of settings.modes) {
    const k = kindOfMode(m);
    if (present.has(k)) weight.set(k, (weight.get(k) ?? 0) + 1);
  }
  const total = [...weight.values()].reduce((a, b) => a + b, 0);
  const out = new Map<CandidateKind, number>();
  if (weight.size < 2) return out;
  for (const [k, w] of weight) out.set(k, Math.ceil((count * w) / total));
  return out;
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
  words: WordSets = NO_WORDS,
): { exercises: SentenceExercise[]; phaseSize: number } {
  const picked = buildExercises(bank, effectiveSettings(settings), rng, states, smart, words) as SentenceExercise[];
  const again = (e: SentenceExercise, mode: 'choose-form' | 'type-form') =>
    e.pair ? makePairExercise(e.sentence, e.slotIdx, e.pair.slotIdx, mode, rng) : makeExercise(e.sentence, e.slotIdx, mode, rng);
  const phase1 = picked.map((e) => again(e, 'choose-form'));
  const phase2 = shuffle(picked, rng).map((e) => again(e, 'type-form'));
  return { exercises: [...phase1, ...phase2], phaseSize: picked.length };
}

/** Те же задания заново (для «Повторить ошибки»), с перемешанными вариантами. */
export function rebuildExercises(exs: CasesExercise[], rng: Rng = Math.random): CasesExercise[] {
  return shuffle(exs, rng).map((e) => {
    if (isSentenceExercise(e))
      return e.pair && (e.mode === 'choose-form' || e.mode === 'type-form')
        ? makePairExercise(e.sentence, e.slotIdx, e.pair.slotIdx, e.mode, rng)
        : makeExercise(e.sentence, e.slotIdx, e.mode, rng);
    return { ...e, key: newKey(e.key, rng) };
  });
}

function draftBase(ex: SentenceExercise) {
  return { module: 'cases', mode: ex.mode, itemId: ex.sentence.id, slot: ex.slotIdx, tags: ex.tags };
}

/** Ошибка согласования: прилагательное в верном падеже, но другого рода или числа. */
const AGREEMENT_TAG = 'error-kind:agreement';

/** Попытка по одному слову выбора: согласование — не путаница падежей. */
function chosenDraft(ex: SentenceExercise, slotIdx: number, slot: Slot, tags: Tag[], o: FormOption): AttemptDraft {
  const agreement = !o.correct && o.gender !== undefined && o.case === slot.case;
  return {
    module: 'cases',
    mode: ex.mode,
    itemId: ex.sentence.id,
    slot: slotIdx,
    tags: agreement ? [...tags, AGREEMENT_TAG] : tags,
    correct: o.correct,
    expected: slot.answer,
    given: o.form,
    givenCategory: agreement ? undefined : o.case,
  };
}

/** «Выбери форму» для пары: две попытки — по существительному и по прилагательному. */
export function gradeChooseFormPair(ex: ChooseFormExercise, o: PairOption): AttemptDraft {
  const p = ex.pair!;
  return {
    ...chosenDraft(ex, ex.slotIdx, ex.slot, ex.tags, o.noun),
    parts: [chosenDraft(ex, p.slotIdx, p.slot, p.tags, o.adj)],
  };
}

export function gradeChooseForm(ex: ChooseFormExercise, option: FormOption): AttemptDraft {
  const agreement = !option.correct && option.gender !== undefined && option.case === ex.slot.case;
  return {
    ...draftBase(ex),
    ...(agreement ? { tags: [...ex.tags, AGREEMENT_TAG] } : {}),
    correct: option.correct,
    expected: ex.slot.answer,
    given: option.form,
    // согласование — не путаница падежей: в матрицу не идёт
    givenCategory: agreement ? undefined : option.case,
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

/** Словари для разбора неверного ввода: таблицы существительных и прилагательных. */
export interface Dictionary {
  lexemes: Lexeme[];
  adjectives?: Adjective[];
}

/**
 * Разбор введённой формы: какого она падежа (по дистракторам, затем по таблице из словаря)
 * или это ошибка согласования (прилагательное верного падежа, но другого рода/числа).
 */
function typedError(slot: Slot, given: string, dict: Dictionary): { givenCategory?: Case; agreement?: boolean } {
  const g = normalize(given);
  if (slot.pos === 'adj') {
    const adj = dict.adjectives?.find((a) => a.lemma === slot.lemma);
    const col = adjColumn(slot.gender, slot.number);
    const d = slot.distractors.find((x) => normalize(x.form) === g);
    if ((d?.gender !== undefined && d.case === slot.case) || (adj && isAdjAgreementError(adj, given, col, slot.case)))
      return { agreement: true };
    if (d) return { givenCategory: d.case };
    return { givenCategory: adj ? findAdjCaseOfForm(adj, given, col, slot.case) : undefined };
  }
  const hit = slot.distractors.find((d) => normalize(d.form) === g);
  // te вместо ci, dwa вместо dwaj — падеж верный, не тот род
  if (hit?.gender !== undefined && hit.case === slot.case) return { agreement: true };
  if (hit) return { givenCategory: hit.case };
  const lx = dict.lexemes.find((l) => l.lemma === slot.lemma);
  return { givenCategory: lx ? findCaseOfForm(lx, given, slot.number, slot.case) : undefined };
}

const asDict = (d: Dictionary | Lexeme[]): Dictionary => (Array.isArray(d) ? { lexemes: d } : d);

/**
 * Формы слова в слоте для разбора опечатки. Местоимения и числительные — без опечаток
 * (в коротких формах каждая буква — грамматика); слово не из словаря — только дистракторы.
 */
function slotFormContext(slot: Slot, dict: Dictionary): FormContext | undefined {
  const distractors = slot.distractors.map((d) => d.form);
  if (slot.pos === 'pron' || slot.pos === 'num') return undefined;
  if (slot.pos === 'adj') {
    const adj = dict.adjectives?.find((a) => a.lemma === slot.lemma);
    return adj ? adjFormContext(adj, adjColumn(slot.gender, slot.number), distractors) : { stem: [], other: distractors };
  }
  const lx = dict.lexemes.find((l) => l.lemma === slot.lemma);
  return lx ? lexemeFormContext(lx, slot.number, distractors) : { stem: [], other: distractors };
}

/** Все верные ответы слота: основной и равноправные варианты (banana / banan). */
export const acceptedForms = (slot: Slot): string[] => [slot.answer, ...(slot.variants ?? [])];

/** Проверка введённого слова для одного слота. */
function typedDraft(ex: SentenceExercise, slotIdx: number, slot: Slot, tags: Tag[], given: string, dict: Dictionary): AttemptDraft {
  const { correct, diacriticOnly, typo } = checkTyped(acceptedForms(slot), given, slotFormContext(slot, dict));
  const err = correct || diacriticOnly ? {} : typedError(slot, given, dict);
  return {
    module: 'cases',
    mode: ex.mode,
    itemId: ex.sentence.id,
    slot: slotIdx,
    tags: err.agreement ? [...tags, AGREEMENT_TAG] : tags,
    correct,
    expected: slot.answer,
    given: given.trim(),
    givenCategory: correct ? slot.case : err.givenCategory,
    diacriticOnly: diacriticOnly || undefined,
    typo: typo || undefined,
  };
}

/** Делит ввод «dużym mieście» на слова пары в порядке предложения (лишние слова — ко второму). */
export function splitPair(given: string): [string, string] {
  const w = given.trim().split(/\s+/).filter(Boolean);
  return [w[0] ?? '', w.slice(1).join(' ')];
}

/** «Впиши форму»: точная проверка с учётом диакритики. У пары — оба слова, две попытки. */
export function gradeTypeForm(ex: TypeFormExercise, given: string, dict: Dictionary | Lexeme[] = []): AttemptDraft {
  const d = asDict(dict);
  if (!ex.pair) return typedDraft(ex, ex.slotIdx, ex.slot, ex.tags, given, d);
  const [first, second] = splitPair(given);
  const [nounGiven, adjGiven] = pairOrder(ex)[0] === 'adj' ? [second, first] : [first, second];
  return {
    ...typedDraft(ex, ex.slotIdx, ex.slot, ex.tags, nounGiven, d),
    parts: [typedDraft(ex, ex.pair.slotIdx, ex.pair.slot, ex.pair.tags, adjGiven, d)],
  };
}

/**
 * «Найди ошибку»: верно, только если найдено нужное слово И исправлено правильно.
 * Тег error-found / error-missed позволяет отдельно смотреть, находишь ли ты ошибку.
 */
export function gradeFindError(
  ex: FindErrorExercise,
  r: { found: boolean; clicked: string; typed?: string },
  dict: Dictionary | Lexeme[] = [],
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
  const d = asDict(dict);
  const { correct, diacriticOnly, typo } = checkTyped(acceptedForms(ex.slot), typed, slotFormContext(ex.slot, d));
  const err = correct || diacriticOnly ? {} : typedError(ex.slot, typed, d);
  return {
    ...draftBase(ex),
    tags: [...ex.tags, 'error-found', ...(err.agreement ? [AGREEMENT_TAG] : [])],
    correct,
    expected: ex.slot.answer,
    given: typed.trim(),
    givenCategory: correct ? ex.slot.case : err.givenCategory,
    diacriticOnly: diacriticOnly || undefined,
    typo: typo || undefined,
  };
}

/** Существительное слота введено в нужном падеже, но в другом числе (по таблице словаря, иначе по дистракторам). */
function slotNumberSlip(slot: Slot, given: string, dict: Dictionary): boolean {
  if (slot.pos !== 'noun') return false;
  const lx = dict.lexemes.find((l) => l.lemma === slot.lemma);
  if (lx) return isOtherNumberForm(lx, given, slot.number, slot.case);
  const g = normalize(given);
  return !!g && slot.distractors.some((d) => normalize(d.form) === g && d.case === slot.case && d.number !== slot.number);
}

/**
 * «Не то число» (§6): существительное в ответе — форма нужного падежа, но другого числа.
 * Тогда ответ не проверяется, а предлагается переответить. Прилагательные и местоимения — без этого.
 */
export function numberSlip(ex: CasesExercise, given: string, dict: Dictionary | Lexeme[] = []): boolean {
  const d = asDict(dict);
  switch (ex.mode) {
    case 'type-form': {
      if (!ex.pair) return slotNumberSlip(ex.slot, given, d);
      const [first, second] = splitPair(given);
      return slotNumberSlip(ex.slot, pairOrder(ex)[0] === 'adj' ? second : first, d);
    }
    case 'find-error':
      return slotNumberSlip(ex.slot, given, d);
    case 'decline': {
      if (ex.adjective && !ex.phrase) return false;
      const noun = ex.phrase ? given.trim().split(/\s+/).slice(1).join(' ') : given;
      return isOtherNumberForm(ex.lexeme, noun, ex.number, ex.case);
    }
    default:
      return false;
  }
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
