// Задания модуля «Глаголы» (SPEC §16.2): клетка (повелительное, вежливое, запрет, условное, gdyby) × тип задания.
import type { AttemptDraft } from '../../core/session/useSession';
import { shuffle, type Rng } from '../../core/random';
import {
  computeStates,
  DEFAULT_SMART,
  hadRecentError,
  poolOf,
  smartNewQuota,
  type ItemState,
  type SmartOptions,
} from '../../core/srs';
import { hardOrder, hardWordCount, NO_WORDS, recoveredPicks, taskPriority, type WordSets } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { checkTyped, normalize } from '../cases/answer';
import {
  COND_CELLS,
  IMP_CELLS,
  PRES_CELLS,
  formsOf,
  type CondCell,
  type ImpCell,
  type Mood,
  type PastCell,
  type PresCell,
  type Verb,
  type VerbSentence,
} from './types';

export const MODULE = 'verbs';

export const VERB_MODES = ['conjugate', 'choose-form', 'identify', 'table', 'sentence'] as const;
export type VerbMode = (typeof VERB_MODES)[number];
export type Skill = 'choice' | 'input' | 'context';
export const SKILL: Record<VerbMode, Skill> = {
  conjugate: 'input',
  'choose-form': 'choice',
  identify: 'choice',
  table: 'input',
  sentence: 'context',
};

/** Вид клетки: повелительное, вежливое (niech pan), запрет (nie + несов.), условное, gdyby. */
export const KINDS = ['imp', 'pol', 'neg', 'cond', 'gdyby'] as const;
export type Kind = (typeof KINDS)[number];
export const MOOD_OF_KIND: Record<Kind, Mood> = {
  imp: 'imp',
  pol: 'imp',
  neg: 'imp',
  cond: 'cond',
  gdyby: 'cond',
};

export const POL_CELLS = ['pan', 'pani', 'państwo'] as const;
export type PolCell = (typeof POL_CELLS)[number];
export const NEG_CELLS = ['2sg', '2pl'] as const;
export type NegCell = (typeof NEG_CELLS)[number];

/** Клетка, которую спрашиваем. */
export type CellId = `imp:${ImpCell}` | `pol:${PolCell}` | `neg:${NegCell}` | `cond:${CondCell}` | `gdyby:${CondCell}`;
/**
 * Любая клетка, включая формы только для дистракторов и «что выбрано»:
 * настоящее время, «nie + сов. вид» (предостережение, а не запрет), «gdyby + условное» (by дважды).
 */
export type AnyCell = CellId | `pres:${PresCell}` | `negpf:${NegCell}` | `gdybyx:${CondCell}`;

export interface VerbOption {
  form: string;
  cell: AnyCell;
}

export interface VerbExercise {
  /** Уникален в подходе */
  key: string;
  mode: VerbMode;
  lemma: string;
  cell: CellId;
  /** «Выбери форму»: 4 варианта, уже перемешаны */
  options?: VerbOption[];
  /** «Определи форму»: 4 клетки-подписи, уже перемешаны */
  idOptions?: AnyCell[];
  /** «Заполни таблицу»: клетки по порядку (первая — cell) */
  table?: CellId[];
  /** «В предложении»: id предложения */
  sentence?: string;
}

/* ---------- словарь глаголов: нужен для запрета (формы видовой пары) ---------- */

let lookup = new Map<string, Verb>();
/** Данные модуля регистрируют свои глаголы (и тесты — свои). */
export function registerVerbs(list: Verb[]) {
  lookup = new Map(list.map((v) => [v.lemma, v]));
}
export const pairOf = (v: Verb): Verb | undefined => (v.pair ? lookup.get(v.pair) : undefined);

let sentenceList: VerbSentence[] = [];
let sentenceById = new Map<string, VerbSentence>();
/** Предложения модуля (SPEC §16.2) — регистрирует data/index.ts, тесты — свои. */
export function registerSentences(list: VerbSentence[]) {
  sentenceList = list;
  sentenceById = new Map(list.map((x) => [x.id, x]));
}
export const sentenceOf = (id: string | undefined) => (id ? sentenceById.get(id) : undefined);
export const sentenceItemId = (id: string) => `verb-sentence:${id}`;

/* ---------- формы клеток ---------- */

export const itemIdOf = (lemma: string, cell: CellId) => `verb:${lemma}:${cell}`;

export const kindOf = (cell: AnyCell) => cell.slice(0, cell.indexOf(':'));
const restOf = (cell: AnyCell) => cell.slice(cell.indexOf(':') + 1);

/** Наклонение клетки (для таблицы в обратной связи). */
export const moodOf = (cell: CellId): Mood => MOOD_OF_KIND[kindOf(cell) as Kind];

/** Окончания условного по лицу и числу: gdy + bym = gdybym. */
const BY: Record<string, string> = {
  '1sg': 'bym',
  '2sg': 'byś',
  '3sg': 'by',
  '1pl': 'byśmy',
  '2pl': 'byście',
  '3pl': 'by',
};

/** Клетка прошедшего 3 лица того же рода и числа: «1sg:f» → «3sg:f». */
const pastCellOf = (c: CondCell): PastCell => `3${c.slice(1)}` as PastCell;

const own = (v: Verb, kind: string, rest: string): string[] => {
  if (kind === 'pres') return formsOf(v.pres[rest as PresCell]);
  if (kind === 'imp') return formsOf(v.imp?.[rest as ImpCell]);
  if (kind === 'cond') return formsOf(v.cond[rest as CondCell]);
  return [];
};

/**
 * Формы клетки. Составные — из форм таблицы: вежливое — niech + pan/pani/państwo + форма из `imp:3sg/3pl`
 * (и «proszę» + инфинитив); запрет — nie + повелительное видовой пары; gdyby — gdy + окончание + прошедшее.
 */
export function cellForms(v: Verb, cell: AnyCell): string[] {
  const kind = kindOf(cell);
  const rest = restOf(cell);
  switch (kind) {
    case 'pol': {
      const src = formsOf(v.imp?.[rest === 'państwo' ? '3pl' : '3sg']);
      if (!src.length) return [];
      return [...src.map((f) => f.replace(/^niech /, `niech ${rest} `)), `proszę ${v.lemma}`];
    }
    case 'neg': {
      const p = pairOf(v);
      return v.aspect === 'pf' && p ? formsOf(p.imp?.[rest as ImpCell]).map((f) => `nie ${f}`) : [];
    }
    case 'negpf':
      return formsOf(v.imp?.[rest as ImpCell]).map((f) => `nie ${f}`);
    case 'gdyby': {
      const by = BY[rest.slice(0, 3)];
      return formsOf(v.past?.[pastCellOf(rest as CondCell)]).map((p) => `gdy${by} ${p}`);
    }
    case 'gdybyx':
      return own(v, 'cond', rest).map((f) => `gdyby ${f}`);
    default:
      return own(v, kind, rest);
  }
}

export const KIND_CELLS: Record<Kind, CellId[]> = {
  imp: IMP_CELLS.map((c) => `imp:${c}` as CellId),
  pol: POL_CELLS.map((c) => `pol:${c}` as CellId),
  neg: NEG_CELLS.map((c) => `neg:${c}` as CellId),
  cond: COND_CELLS.map((c) => `cond:${c}` as CellId),
  gdyby: COND_CELLS.map((c) => `gdyby:${c}` as CellId),
};
const ASKED: CellId[] = KINDS.flatMap((k) => KIND_CELLS[k]);
const EXTRA: AnyCell[] = [
  ...PRES_CELLS.map((c) => `pres:${c}` as AnyCell),
  ...NEG_CELLS.map((c) => `negpf:${c}` as AnyCell),
  ...COND_CELLS.map((c) => `gdybyx:${c}` as AnyCell),
];
const ALL_CELLS: AnyCell[] = [...ASKED, ...EXTRA];

/** Клетки глагола, у которых есть форма. */
export const cellsOf = (v: Verb, kinds: readonly Kind[] = KINDS): CellId[] =>
  kinds.flatMap((k) => KIND_CELLS[k]).filter((c) => cellForms(v, c).length > 0);

/** Лицо, число и род клетки: «cond:1pl:m-pers» → 1, pl, m-pers. У вежливой — 3 лицо. */
export function cellParts(cell: AnyCell): {
  person: string;
  number: 'sg' | 'pl';
  gender?: string;
} {
  const rest = restOf(cell);
  if (kindOf(cell) === 'pol')
    return {
      person: '3',
      number: rest === 'państwo' ? 'pl' : 'sg',
      gender: rest === 'pani' ? 'f' : rest === 'pan' ? 'm' : 'm-pers',
    };
  const [pn, gender] = rest.split(':');
  return {
    person: pn[0],
    number: pn.slice(1) as 'sg' | 'pl',
    ...(gender ? { gender } : {}),
  };
}

/* ---------- трудные формы ---------- */

/**
 * Повелительное «трудное», если форма для ty не равна форме «oni» без -ą / -ią (czytają → czytaj,
 * mówią → mów — не трудные; robią → rób, idą → idź, zamkną → zamknij, są → bądź — трудные).
 */
export function impHard(v: Verb | undefined): boolean {
  if (!v) return false;
  const base = formsOf(v.pres['3pl'])[0];
  const ty = formsOf(v.imp?.['2sg'])[0];
  if (!base || !ty) return false;
  return ty !== base.replace(/ą$/, '') && ty !== base.replace(/ią$/, '');
}

/** Ожидаемая «по аналогии» форма прошедшего из м. р.: pisał → pisała / pisało / pisali / pisały. */
const naivePast = (m: string, g: string) =>
  g === 'f' ? `${m}a` : g === 'n' ? `${m}o` : g === 'm-pers' ? `${m.replace(/ł$/, 'l')}i` : g === 'other' ? `${m}y` : m;

/**
 * Условное / gdyby «трудное», если прошедшее м. р. не равно инфинитиву с -ł вместо -ć (jadł, szedł,
 * wiedział, mógł), или форма клетки не получается из него по аналогии (zamknęła, wiedzieli, jedli).
 */
export function condHard(v: Verb, c: CondCell): boolean {
  const m = formsOf(v.past?.['3sg:m'])[0];
  if (!m) return false;
  if (m !== v.lemma.replace(/ć$/, 'ł')) return true;
  const [pn, g] = c.split(':');
  const cond = formsOf(v.cond[c])[0];
  const by = BY[pn];
  if (!cond?.endsWith(by)) return true;
  return cond.slice(0, -by.length) !== naivePast(m, g);
}

export function isHard(v: Verb, cell: CellId): boolean {
  const kind = kindOf(cell);
  if (kind === 'imp') return impHard(v);
  if (kind === 'neg') return impHard(pairOf(v));
  if (kind === 'cond' || kind === 'gdyby') return condHard(v, restOf(cell) as CondCell);
  return false;
}

/* ---------- статусы ---------- */

/** Ключ статуса: навык | itemId (SPEC §16.2). Части «Заполни таблицу» — свои клетки. */
export function verbKey(a: Attempt): string | null {
  if (a.module !== MODULE) return null;
  const skill = SKILL[a.mode as VerbMode];
  return skill ? `${skill}|${a.itemId}` : null;
}

export type StateMap = Map<string, ItemState>;
export const verbStates = (attempts: Attempt[], now: number = Date.now()): StateMap => computeStates(attempts, verbKey, now);

export const stateKey = (mode: VerbMode, lemma: string, cell: CellId) => `${SKILL[mode]}|${itemIdOf(lemma, cell)}`;

/* ---------- варианты ---------- */

const OTHER_PERSON: Record<string, string> = { '1': '2', '2': '1', '3': '1' };

/** Типичные путаницы: соседние клетки (другое число, род, лицо) и ловушки вида задания. */
export function confusableCells(cell: CellId): AnyCell[] {
  const kind = kindOf(cell);
  const r = restOf(cell);
  if (kind === 'imp') {
    const map: Record<ImpCell, AnyCell[]> = {
      '2sg': ['imp:2pl', 'pres:2sg', 'imp:1pl', 'imp:3sg'],
      '2pl': ['imp:2sg', 'pres:2pl', 'imp:1pl', 'imp:3pl'],
      '1pl': ['pres:1pl', 'imp:2pl', 'imp:2sg', 'imp:3pl'],
      '3sg': ['imp:3pl', 'imp:2sg', 'pres:3sg', 'imp:2pl'],
      '3pl': ['imp:3sg', 'imp:2pl', 'pres:3pl', 'imp:1pl'],
    };
    return map[r as ImpCell];
  }
  // вежливо одному человеку — главная ловушка «wy» (zamknijcie)
  if (kind === 'pol') return r === 'państwo' ? ['imp:2pl', 'pol:pan', 'imp:3pl'] : ['imp:2pl', 'imp:2sg', 'imp:3sg', 'pol:państwo'];
  if (kind === 'neg') return [`negpf:${r}`, `imp:${r}`, `neg:${r === '2sg' ? '2pl' : '2sg'}`] as AnyCell[];
  const { person, number, gender } = cellParts(cell);
  const p2 = OTHER_PERSON[person];
  let near: string[];
  if (r === '3sg:n') near = ['3sg:m', '3sg:f', '3pl:other'];
  else if (number === 'sg')
    near = [`${person}sg:${gender === 'm' ? 'f' : 'm'}`, `${person}pl:${gender === 'm' ? 'm-pers' : 'other'}`, `${p2}sg:${gender}`];
  else
    near = [
      `${person}pl:${gender === 'm-pers' ? 'other' : 'm-pers'}`,
      `${person}sg:${gender === 'm-pers' ? 'm' : 'f'}`,
      `${p2}pl:${gender}`,
    ];
  // gdyby: главная ловушка — «by» дважды (gdyby zrobiłabym) и условное без gdyby
  if (kind === 'gdyby') return [`gdybyx:${r}`, `cond:${r}`, ...near.map((n) => `gdyby:${n}`)] as AnyCell[];
  return near.map((n) => `cond:${n}`) as AnyCell[];
}

/** «Выбери форму»: ответ + 3 настоящие формы того же глагола из других клеток, перемешаны. */
export function makeOptions(v: Verb, cell: CellId, rng: Rng = Math.random): VerbOption[] {
  const right = cellForms(v, cell);
  const taken = new Set(right.map(normalize));
  const out: VerbOption[] = [{ form: right[0], cell }];
  const sameKind = ALL_CELLS.filter((c) => kindOf(c) === kindOf(cell) && c !== cell);
  for (const c of [...confusableCells(cell), ...shuffle(sameKind, rng)]) {
    if (out.length >= 4) break;
    const f = cellForms(v, c)[0];
    if (!f || taken.has(normalize(f))) continue;
    taken.add(normalize(f));
    out.push({ form: f, cell: c });
  }
  return shuffle(out, rng);
}

/** «Определи форму» — только повелительное и условное: у них форма сама по себе что-то значит. */
export const canIdentify = (cell: CellId) => kindOf(cell) === 'imp' || kindOf(cell) === 'cond';

/** «Определи форму»: 4 клетки-подписи; клетки с той же формой в варианты не берутся. */
export function makeIdOptions(v: Verb, cell: CellId, rng: Rng = Math.random): AnyCell[] {
  const shown = new Set(cellForms(v, cell).map(normalize));
  const out: AnyCell[] = [cell];
  const sameMood = ALL_CELLS.filter((c) => (kindOf(c) === kindOf(cell) || (kindOf(cell) === 'imp' && kindOf(c) === 'pres')) && c !== cell);
  for (const c of [...confusableCells(cell), ...shuffle(sameMood, rng)]) {
    if (out.length >= 4) break;
    const forms = cellForms(v, c);
    if (!forms.length || forms.some((f) => shown.has(normalize(f))) || out.includes(c)) continue;
    out.push(c);
  }
  return shuffle(out, rng);
}

/** «Заполни таблицу»: повелительное (5 клеток) или условное одного рода (6 клеток). */
export function tableCells(v: Verb, cell: CellId): CellId[] {
  if (kindOf(cell) === 'imp') return KIND_CELLS.imp.filter((c) => cellForms(v, c).length);
  const g = cellParts(cell).gender;
  const fem = g === 'f' || g === 'other';
  return (
    fem
      ? ['1sg:f', '2sg:f', '3sg:f', '1pl:other', '2pl:other', '3pl:other']
      : ['1sg:m', '2sg:m', '3sg:m', '1pl:m-pers', '2pl:m-pers', '3pl:m-pers']
  ).map((c) => `cond:${c}` as CellId);
}

/* ---------- проверка и теги ---------- */

export function tagsFor(v: Verb, cell: CellId, mode: VerbMode, sentence?: string): string[] {
  const { person, number, gender } = cellParts(cell);
  const kind = kindOf(cell) as Kind;
  return [
    `module:${MODULE}`,
    `mode:${mode}`,
    `skill:${SKILL[mode]}`,
    `lemma:${v.lemma}`,
    `aspect:${v.aspect}`,
    `kind:${kind}`,
    `mood:${MOOD_OF_KIND[kind]}`,
    `person:${person}`,
    `number:${number}`,
    ...(gender ? [`gender:${gender}`] : []),
    `cell:${cell}`,
    ...(sentence ? [`sentence:${sentence}`] : []),
    ...(isHard(v, cell) ? ['hard'] : []),
  ];
}

/** Какой клетке соответствует введённое (для «что выбрано»). */
export function cellOfForm(v: Verb, given: string): AnyCell | undefined {
  const g = normalize(given);
  return ALL_CELLS.find((c) => cellForms(v, c).some((f) => normalize(f) === g));
}

/** Все формы глагола (и его пары) — совпадение с ними не опечатка. */
const allForms = (v: Verb) => [
  ...ALL_CELLS.flatMap((c) => cellForms(v, c)),
  ...(pairOf(v) ? ALL_CELLS.flatMap((c) => cellForms(pairOf(v)!, c)) : []),
];

/** Однословные формы того же глагола — по их общему началу видно, где начинается изменяемая часть. */
function stemForms(v: Verb, cell: CellId): string[] {
  const src = kindOf(cell) === 'neg' ? (pairOf(v) ?? v) : v;
  const kinds: AnyCell[] =
    kindOf(cell) === 'gdyby' ? KIND_CELLS.gdyby : MOOD_OF_KIND[kindOf(cell) as Kind] === 'imp' ? KIND_CELLS.imp : KIND_CELLS.cond;
  return kinds.flatMap((c) => cellForms(src, c)).map((f) => f.split(' ').pop()!);
}

function draft(
  v: Verb,
  cell: CellId,
  mode: VerbMode,
  given: string,
  res: { correct: boolean; diacriticOnly?: boolean; typo?: boolean },
  givenCell?: AnyCell,
  expected = cellForms(v, cell).join(' / '),
  sentence?: string,
): AttemptDraft {
  return {
    module: MODULE,
    mode,
    itemId: sentence ? sentenceItemId(sentence) : itemIdOf(v.lemma, cell),
    correct: res.correct,
    expected,
    given,
    ...(!res.correct && givenCell && givenCell !== cell ? { givenCategory: givenCell } : {}),
    ...(res.diacriticOnly ? { diacriticOnly: true } : {}),
    ...(res.typo ? { typo: true } : {}),
    tags: tagsFor(v, cell, mode, sentence),
  };
}

function typedDraft(v: Verb, cell: CellId, mode: VerbMode, given: string, sentence?: string): AttemptDraft {
  const res = checkTyped(cellForms(v, cell), given, {
    stem: stemForms(v, cell),
    other: allForms(v),
  });
  return draft(v, cell, mode, given.trim(), res, res.correct ? undefined : cellOfForm(v, given), undefined, sentence);
}

/** «Проспрягай»: регистр и пробелы не важны, диакритика — важна; опечатка — как у падежей (§6). */
export const gradeTyped = (v: Verb, ex: VerbExercise, given: string): AttemptDraft => typedDraft(v, ex.cell, ex.mode, given, ex.sentence);

/** «Выбери форму». */
export function gradeChoice(v: Verb, ex: VerbExercise, option: VerbOption): AttemptDraft {
  const correct = cellForms(v, ex.cell).some((f) => normalize(f) === normalize(option.form));
  return draft(v, ex.cell, ex.mode, option.form, { correct }, option.cell);
}

/** «Определи форму»: верно, если у выбранной клетки та же форма. expected / given — id клеток. */
export function gradeIdentify(v: Verb, ex: VerbExercise, chosen: AnyCell): AttemptDraft {
  const shown = new Set(cellForms(v, ex.cell).map(normalize));
  const correct = chosen === ex.cell || cellForms(v, chosen).some((f) => shown.has(normalize(f)));
  return draft(v, ex.cell, ex.mode, chosen, { correct }, chosen, ex.cell);
}

/** «Заполни таблицу»: каждая клетка — своя попытка (основная — первая, остальные — parts). */
export function gradeTable(v: Verb, ex: VerbExercise, given: string[]): AttemptDraft {
  const cells = ex.table ?? [ex.cell];
  const drafts = cells.map((c, i) => typedDraft(v, c, 'table', given[i] ?? ''));
  const [main, ...parts] = drafts;
  return parts.length ? { ...main, parts } : main;
}

/* ---------- подбор ---------- */

export type VerbPool = 'smart' | 'new' | 'errors' | 'due' | 'hard' | 'all';

export interface VerbSettings {
  /** Режимы подхода (хотя бы один); виды форм внутри — вперемешку (SPEC §16.2) */
  modes: VerbMode[];
  /** Топ-N по rank; 0 — все (и глаголы без rank) */
  top: number;
  /** Только неправильные формы (SPEC §16.2); ключ `hard` в хранилище — старый, не переименовывать */
  hard: boolean;
  pool: VerbPool;
  count: number;
}

export const TOP_CHOICES = [25, 50, 100, 0];

/** Порядок карточек в форме подхода. */
export const MODE_ORDER: VerbMode[] = ['sentence', 'conjugate', 'choose-form', 'identify', 'table'];

export const DEFAULT_VERB_SETTINGS: VerbSettings = {
  modes: ['sentence'],
  top: 50,
  hard: false,
  pool: 'smart',
  count: 10,
};

export const filteredVerbs = (verbs: Verb[], s: Pick<VerbSettings, 'top'>): Verb[] =>
  verbs.filter((v) => s.top === 0 || (v.rank !== undefined && v.rank <= s.top));

export interface Candidate {
  verb: Verb;
  cell: CellId;
  mode: VerbMode;
  /** «В предложении» */
  sentence?: VerbSentence;
}

/** Ключ статуса кандидата: у предложения — своё, у клетки — навык | клетка. */
const candKey = (c: Candidate) =>
  c.sentence ? `${SKILL.sentence}|${sentenceItemId(c.sentence.id)}` : stateKey(c.mode, c.verb.lemma, c.cell);

/** Таблицы глагола для «Заполни таблицу»: повелительное, условное м. и ж. (по первой клетке). */
export function tableRoots(v: Verb): CellId[] {
  return (['imp:2sg', 'cond:1sg:m', 'cond:1sg:f'] as CellId[]).filter((c) => cellForms(v, c).length);
}

/** Таблица трудная, если трудная хоть одна её клетка. */
const tableHard = (v: Verb, root: CellId) => tableCells(v, root).some((c) => isHard(v, c));

/** Предложения под фильтры: топ-N к ним не применяется (подобраны вручную), «Только неправильные формы» — да. */
export function sentenceCandidates(s: Pick<VerbSettings, 'hard'>, list: VerbSentence[] = sentenceList): Candidate[] {
  return list.flatMap((sentence) => {
    const verb = lookup.get(sentence.lemma);
    const cell = sentence.cell as CellId;
    if (!verb || !cellForms(verb, cell).length || (s.hard && !isHard(verb, cell))) return [];
    return [{ verb, cell, mode: 'sentence' as const, sentence }];
  });
}

/** Все задания одного режима под фильтры. */
export function candidates(verbs: Verb[], s: VerbSettings, mode: VerbMode): Candidate[] {
  if (mode === 'sentence') return sentenceCandidates(s);
  return filteredVerbs(verbs, s).flatMap((verb): Candidate[] => {
    if (mode === 'table')
      return tableRoots(verb)
        .filter((cell) => !s.hard || tableHard(verb, cell))
        .map((cell) => ({ verb, cell, mode }));
    return cellsOf(verb)
      .filter((cell) => (mode !== 'identify' || canIdentify(cell)) && (!s.hard || isHard(verb, cell)))
      .map((cell) => ({ verb, cell, mode }));
  });
}

let seq = 0;
export function makeExercise(c: Candidate, rng: Rng = Math.random): VerbExercise {
  return {
    key: `${c.mode}:${c.sentence?.id ?? c.verb.lemma}:${c.cell}:${Date.now().toString(36)}${(seq++).toString(36)}`,
    mode: c.mode,
    lemma: c.verb.lemma,
    cell: c.cell,
    ...(c.mode === 'choose-form' ? { options: makeOptions(c.verb, c.cell, rng) } : {}),
    ...(c.mode === 'identify' ? { idOptions: makeIdOptions(c.verb, c.cell, rng) } : {}),
    ...(c.mode === 'table' ? { table: tableCells(c.verb, c.cell) } : {}),
    ...(c.sentence ? { sentence: c.sentence.id } : {}),
  };
}

export interface BuildOptions {
  smart?: SmartOptions;
  now?: number;
  /** Трудные и недавно трудные глаголы (SPEC §8) */
  words?: WordSets;
}

/** Доля видов форм в подходе: клеток условного и gdyby у глагола 26, повелительных — 10, а нужны все поровну. */
export const KIND_WEIGHT: Record<Kind, number> = {
  imp: 3,
  pol: 1.5,
  neg: 1.5,
  cond: 2,
  gdyby: 2,
};

/** Перемешать так, чтобы виды форм шли по весам KIND_WEIGHT, а не по числу клеток. */
export function mixKinds(list: Candidate[], rng: Rng = Math.random): Candidate[] {
  const groups = new Map<Kind, Candidate[]>();
  for (const c of shuffle(list, rng)) {
    const k = kindOf(c.cell) as Kind;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(c);
  }
  const out: Candidate[] = [];
  while (groups.size) {
    const kinds = [...groups.keys()];
    let x = rng() * kinds.reduce((sum, k) => sum + KIND_WEIGHT[k], 0);
    const k = kinds.find((k) => (x -= KIND_WEIGHT[k]) < 0) ?? kinds[kinds.length - 1];
    const g = groups.get(k)!;
    out.push(g.pop()!);
    if (!g.length) groups.delete(k);
  }
  return out;
}

/** Чередовать списки режимов поровну; одна клетка глагола (не предложение) — один раз. */
function interleave(lists: Candidate[][]): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const idx = lists.map(() => 0);
  for (let left = true; left; ) {
    left = false;
    lists.forEach((list, i) => {
      while (idx[i] < list.length) {
        const c = list[idx[i]++];
        const key = c.sentence ? `s:${c.sentence.id}` : `${c.verb.lemma}:${c.cell}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(c);
        left = true;
        break;
      }
    });
  }
  return out;
}

/**
 * Подбор как у падежей (SPEC §8): «Умная» — до квоты новых, остальные места — ошибки → повторение →
 * новые → остальные (давно не виденные раньше); у каждого режима — свой список, режимы чередуются.
 */
export function buildVerbExercises(
  verbs: Verb[],
  s: VerbSettings,
  rng: Rng = Math.random,
  states: StateMap = new Map(),
  opts: BuildOptions = {},
): VerbExercise[] {
  const picked = pickCandidates(verbs, s, rng, states, opts).slice(0, s.count);
  return shuffle(picked, rng).map((c) => makeExercise(c, rng));
}

/** Задания группы по порядку отбора (без обрезки по количеству) — и для счётчиков групп в форме. */
export function pickCandidates(
  verbs: Verb[],
  s: VerbSettings,
  rng: Rng = Math.random,
  states: StateMap = new Map(),
  opts: BuildOptions = {},
): Candidate[] {
  return interleave(s.modes.map((m) => pickFrom(candidates(verbs, s, m), s, rng, states, opts)));
}

/** Трудные глаголы в выбранных режимах и фильтрах: всего и не засчитанных сегодня (кнопка и плашка). */
export const hardVerbsAvailable = (verbs: Verb[], s: VerbSettings, states: StateMap, words: WordSets) =>
  hardWordCount(
    pickCandidates(verbs, { ...s, pool: 'hard' }, Math.random, states, { words }),
    (c) => [c.verb.lemma],
    words.hard,
  );

/** Невыбранные режимы, где ждут не засчитанные сегодня трудные глаголы, которых нет в выбранных. */
export function hardVerbsElsewhere(
  verbs: Verb[],
  s: VerbSettings,
  states: StateMap,
  words: WordSets,
): { mode: VerbMode; words: number }[] {
  const lemmasIn = (x: VerbSettings) =>
    pickCandidates(verbs, { ...x, pool: 'hard' }, Math.random, states, { words }).map((c) => c.verb.lemma);
  const here = new Set(lemmasIn(s));
  return MODE_ORDER.filter((m) => !s.modes.includes(m))
    .map((m) => ({
      mode: m,
      words: new Set(
        lemmasIn({ ...s, modes: [m] }).filter((l) => !here.has(l) && words.hard.get(l)?.doneToday === false),
      ).size,
    }))
    .filter((x) => x.words > 0);
}

function pickFrom(cands: Candidate[], s: VerbSettings, rng: Rng, states: StateMap, opts: BuildOptions): Candidate[] {
  const smart = opts.smart ?? DEFAULT_SMART;
  const now = opts.now ?? Date.now();
  const st = (c: Candidate) => states.get(candKey(c));
  const words = opts.words ?? NO_WORDS;
  const lemmas = (c: Candidate) => [c.verb.lemma];
  if (s.pool === 'all') return mixKinds(cands, rng);
  // «Трудные слова»: по кругу глаголов от самых трудных (SPEC §8)
  // внутри глагола — сначала задания, где ошибся
  if (s.pool === 'hard') return hardOrder(cands, lemmas, words.hard, rng, (c) => taskPriority(st(c)));
  const g: Record<'new' | 'errors' | 'due' | 'rest', Candidate[]> = { new: [], errors: [], due: [], rest: [] };
  for (const c of cands) g[poolOf(st(c))].push(c);
  const rest = [...g.rest].sort((a, b) => st(a)!.lastTs - st(b)!.lastTs);
  if (s.pool === 'smart') {
    const fresh = mixKinds(g.new, rng).slice(0, smart.newLeft);
    const reserved = fresh.slice(0, smartNewQuota(s.count, smart.newQuota));
    const due = mixKinds(g.due, rng);
    // недавно вышедшие из трудных глаголы — до RECOVERED_SLOTS мест сразу после ошибок
    const boost = recoveredPicks([...due, ...rest], lemmas, words.recovered);
    const boosted = new Set(boost);
    const without = (list: Candidate[]) => list.filter((c) => !boosted.has(c));
    return [
      ...reserved,
      ...mixKinds(g.errors, rng),
      ...boost,
      ...without(due),
      ...fresh.slice(reserved.length),
      ...without(rest),
    ];
  }
  if (s.pool === 'due') return [...mixKinds(g.due, rng), ...rest];
  if (s.pool === 'errors')
    return [
      ...mixKinds(g.errors, rng),
      ...mixKinds(
        cands.filter((c) => poolOf(st(c)) !== 'errors' && hadRecentError(st(c), now)),
        rng,
      ),
    ];
  return mixKinds(g.new, rng);
}

/** «Повторить ошибки»: те же задания и режимы, варианты перемешаны заново. */
export function rebuildExercises(exs: VerbExercise[], byLemma: Map<string, Verb>, rng: Rng = Math.random): VerbExercise[] {
  return shuffle(exs, rng).flatMap((e) => {
    const verb = byLemma.get(e.lemma);
    const sentence = sentenceOf(e.sentence);
    if (e.sentence && !sentence) return [];
    return verb ? [makeExercise({ verb, cell: e.cell, mode: e.mode, ...(sentence ? { sentence } : {}) }, rng)] : [];
  });
}

/** Счётчики для полоски прогресса: по заданиям выбранных режимов. */
export function progressCounts(verbs: Verb[], s: VerbSettings, states: StateMap, now: number = Date.now()) {
  const counts = { total: 0, new: 0, learning: 0, known: 0, errors: 0, due: 0 };
  for (const mode of s.modes)
    for (const c of candidates(verbs, s, mode)) {
      counts.total++;
      const state = states.get(candKey(c));
      if (!state) counts.new++;
      else if (hadRecentError(state, now)) counts.errors++;
      else if (state.status === 'known') counts.known++;
      else counts.learning++;
      if (state?.due && state.status !== 'error') counts.due++;
    }
  return counts;
}
