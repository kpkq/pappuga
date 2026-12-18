import type { AttemptDraft } from '../../core/session/useSession';
import { checkTyped, normalize, type FormContext } from './answer';
import type { DeclineExercise, SessionSettings } from './exercises';
import { pickOne, type Rng } from '../../core/random';
import {
  ADJ_COLUMNS,
  adjColumnForms,
  CASES,
  NUMBERS,
  lexemeForms,
  type AdjColumn,
  type Adjective,
  type Case,
  type Gender,
  type GNumber,
  type Lexeme,
} from './types';

export interface DeclineCell {
  lexeme: Lexeme;
  case: Case;
  number: GNumber;
}

/**
 * Клетки парадигмы под фильтры. Пропускаем Mianownik ед. ч. (это сама лемма)
 * и Wołacz мн. ч. (всегда совпадает с Mianownikiem мн. ч.).
 */
export function candidateCells(
  lexemes: Lexeme[],
  s: Pick<SessionSettings, 'cases' | 'onlyExceptions'> & {
    number?: SessionSettings['number'];
    topWords?: SessionSettings['topWords'];
  },
): DeclineCell[] {
  const out: DeclineCell[] = [];
  for (const lexeme of lexemes) {
    if (s.onlyExceptions && !lexeme.exception) continue;
    // «топ-N»: только частотные слова с rank ≤ N; слова вне списка — только в «все»
    if (s.topWords && (lexeme.rank === undefined || lexeme.rank > s.topWords)) continue;
    for (const number of NUMBERS)
      for (const c of CASES) {
        if (number === 'pl' && !lexeme.forms.pl) continue;
        if (s.number && s.number !== 'all' && number !== s.number) continue;
        if (c === 'M' && number === 'sg') continue;
        if (c === 'W' && number === 'pl') continue;
        if (s.cases.length && !s.cases.includes(c)) continue;
        out.push({ lexeme, case: c, number });
      }
  }
  return out;
}

export function makeDeclineExercise(cell: DeclineCell, key: string): DeclineExercise {
  const { lexeme } = cell;
  const tags = [
    'module:cases',
    `case:${cell.case}`,
    `number:${cell.number}`,
    `gender:${lexeme.gender}`,
    `pos:${lexeme.pos}`,
    `lemma:${lexeme.lemma}`,
    'mode:decline',
  ];
  if (lexeme.exception) tags.push('exception');
  return {
    mode: 'decline',
    key,
    // клетка таблицы — отдельное задание для статусов прогресса
    itemId: `lexeme:${lexeme.lemma}:${cell.number}:${cell.case}`,
    lexeme,
    case: cell.case,
    number: cell.number,
    accepted: lexemeForms(lexeme, cell.number, cell.case),
    tags,
  };
}

/** Если введена форма из другой клетки парадигмы — какого она падежа (сначала ищем в том же числе). */
export function findCaseOfForm(lexeme: Lexeme, form: string, prefer: GNumber, exclude: Case): Case | undefined {
  const g = normalize(form);
  for (const n of [prefer, ...NUMBERS.filter((x) => x !== prefer)])
    for (const c of CASES) {
      if (c === exclude && n === prefer) continue;
      if (lexemeForms(lexeme, n, c).some((f) => normalize(f) === g)) return c;
    }
  return undefined;
}

/**
 * Форма — нужного падежа, но другого числа (domy вместо dom), и не форма ни одного падежа
 * нужного числа: тогда ясно, что перепутано именно число (§6 «Не то число»).
 */
export function isOtherNumberForm(lexeme: Lexeme, form: string, n: GNumber, c: Case): boolean {
  const g = normalize(form);
  if (!g) return false;
  const has = (num: GNumber, cs: Case) => lexemeForms(lexeme, num, cs).some((f) => normalize(f) === g);
  if (CASES.some((cs) => has(n, cs))) return false;
  return NUMBERS.some((x) => x !== n && has(x, c));
}

/** Формы существительного для разбора опечатки: начало — по формам того же числа. */
export function lexemeFormContext(lx: Lexeme, n: GNumber, extra: string[] = []): FormContext {
  return {
    stem: CASES.flatMap((c) => lexemeForms(lx, n, c)),
    other: [...NUMBERS.flatMap((x) => CASES.flatMap((c) => lexemeForms(lx, x, c))), ...extra],
  };
}

/** Формы прилагательного для разбора опечатки: начало — по столбцу таблицы. */
export function adjFormContext(adj: Adjective, col: AdjColumn, extra: string[] = []): FormContext {
  return {
    stem: CASES.flatMap((c) => adjColumnForms(adj, col, c)),
    other: [...ADJ_COLUMNS.flatMap((x) => CASES.flatMap((c) => adjColumnForms(adj, x, c))), ...extra],
  };
}

export function gradeDecline(ex: DeclineExercise, given: string): AttemptDraft {
  if (ex.phrase) {
    // «nowym domu»: первое слово — прилагательное, остальное — существительное
    const w = given.trim().split(/\s+/).filter(Boolean);
    const adjGiven = w[0] ?? '';
    const nounGiven = w.slice(1).join(' ');
    const { phrase, ...adjEx } = ex;
    const noun = checkTyped(phrase.accepted, nounGiven, lexemeFormContext(ex.lexeme, ex.number));
    return {
      ...gradeDecline(adjEx, adjGiven),
      parts: [
        {
          module: 'cases',
          mode: 'decline',
          itemId: phrase.itemId,
          tags: phrase.tags,
          correct: noun.correct,
          expected: phrase.accepted.join(' / '),
          given: nounGiven,
          givenCategory: noun.correct ? ex.case : findCaseOfForm(ex.lexeme, nounGiven, ex.number, ex.case),
          diacriticOnly: noun.diacriticOnly || undefined,
          typo: noun.typo || undefined,
        },
      ],
    };
  }
  const ctx =
    ex.adjective && ex.column ? adjFormContext(ex.adjective, ex.column) : lexemeFormContext(ex.lexeme, ex.number);
  const { correct, diacriticOnly, typo } = checkTyped(ex.accepted, given, ctx);
  const givenCase = correct
    ? ex.case
    : ex.adjective && ex.column
      ? findAdjCaseOfForm(ex.adjective, given, ex.column, ex.case)
      : findCaseOfForm(ex.lexeme, given, ex.number, ex.case);
  return {
    module: 'cases',
    mode: 'decline',
    itemId: ex.itemId,
    tags: ex.tags,
    correct,
    expected: ex.accepted.join(' / '),
    given: given.trim(),
    givenCategory: givenCase,
    diacriticOnly: diacriticOnly || undefined,
    typo: typo || undefined,
  };
}

// ——— Прилагательные ———

export const adjColumnNumber = (col: AdjColumn): GNumber => (col.startsWith('pl') ? 'pl' : 'sg');

/** Одна клетка таблицы прилагательного. */
export interface AdjCell {
  column: AdjColumn;
  case: Case;
}

/**
 * Задание «Просклоняй» для прилагательного — одна форма: клетки с одинаковыми формами склеены
 * (nowego = Р. м./ср. ед. = В. м. одуш.), при показе выбирается одна из них. Не спрашиваем
 * И. ед. м. р. (это сама лемма) и Wołacz (у прилагательных всегда = Mianownik).
 */
export interface AdjGroup {
  adjective: Adjective;
  itemId: string;
  forms: string[];
  cells: AdjCell[];
}

export function candidateAdjGroups(
  adjectives: Adjective[],
  s: Pick<SessionSettings, 'cases' | 'onlyExceptions'> & {
    number?: SessionSettings['number'];
    topWords?: SessionSettings['topWords'];
  },
): AdjGroup[] {
  // у прилагательных из словаря нет исключений
  if (s.onlyExceptions) return [];
  const out: AdjGroup[] = [];
  for (const adjective of adjectives) {
    if (s.topWords && (adjective.rank === undefined || adjective.rank > s.topWords)) continue;
    const groups = new Map<string, AdjGroup>();
    for (const column of ADJ_COLUMNS)
      for (const c of CASES) {
        if (c === 'W') continue;
        if (c === 'M' && (column === 'sg:m-anim' || column === 'sg:m-inan')) continue;
        if (s.number && s.number !== 'all' && adjColumnNumber(column) !== s.number) continue;
        if (s.cases.length && !s.cases.includes(c)) continue;
        const forms = adjColumnForms(adjective, column, c);
        const key = forms.join('/');
        const g = groups.get(key);
        if (g) g.cells.push({ column, case: c });
        else groups.set(key, { adjective, itemId: `adj:${adjective.lemma}:${key}`, forms, cells: [{ column, case: c }] });
      }
    out.push(...groups.values());
  }
  return out;
}

/** Роды существительного-якоря для столбца таблицы прилагательного. */
const ANCHOR_GENDERS: Record<AdjColumn, Gender[]> = {
  'sg:m-anim': ['m-pers', 'm-anim'],
  'sg:m-inan': ['m-inan'],
  'sg:f': ['f'],
  'sg:n': ['n'],
  'pl:m-pers': ['m-pers'],
  'pl:other': ['m-anim', 'm-inan', 'f', 'n'],
};

/** Существительное, по которому виден род: частотное, без исключений, с нужным числом. */
export function anchorNoun(lexemes: Lexeme[], column: AdjColumn, rng: Rng = Math.random): Lexeme {
  const genders = ANCHOR_GENDERS[column];
  const fits = (l: Lexeme) => genders.includes(l.gender) && (adjColumnNumber(column) === 'sg' || !!l.forms.pl);
  const common = lexemes.filter((l) => fits(l) && !l.exception && l.rank !== undefined && l.rank <= 150);
  const pool = common.length ? common : lexemes.filter(fits);
  return pickOne(pool, rng);
}

/**
 * Задание на прилагательное. phrase — пара: существительное-якорь тоже склоняется
 * («nowy dom → Ms» → «nowym domu»), его клетка — вторая попытка.
 */
export function makeAdjDeclineExercise(g: AdjGroup, lexemes: Lexeme[], rng: Rng, key: string, phrase = false): DeclineExercise {
  const cell = pickOne(g.cells, rng);
  const lexeme = anchorNoun(lexemes, cell.column, rng);
  const number = adjColumnNumber(cell.column);
  const nounCell = phrase
    ? makeDeclineExercise({ lexeme, case: cell.case, number }, key)
    : undefined;
  return {
    ...(nounCell ? { phrase: { itemId: nounCell.itemId, accepted: nounCell.accepted, tags: nounCell.tags } } : {}),
    mode: 'decline',
    key,
    itemId: g.itemId,
    lexeme,
    adjective: g.adjective,
    column: cell.column,
    case: cell.case,
    number,
    accepted: g.forms,
    tags: [
      'module:cases',
      `case:${cell.case}`,
      `number:${number}`,
      `gender:${lexeme.gender}`,
      'pos:adj',
      `lemma:${g.adjective.lemma}`,
      'mode:decline',
    ],
  };
}

/**
 * Какого падежа введённая форма прилагательного: сначала в том же столбце, потом в других.
 * Если форма того же падежа, но другого рода/числа — undefined (это ошибка согласования, не падежа).
 */
export function findAdjCaseOfForm(adj: Adjective, form: string, column: AdjColumn, exclude: Case): Case | undefined {
  const g = normalize(form);
  const has = (col: AdjColumn, c: Case) => adjColumnForms(adj, col, c).some((f) => normalize(f) === g);
  for (const c of CASES) if (c !== exclude && c !== 'W' && has(column, c)) return c;
  if (ADJ_COLUMNS.some((col) => has(col, exclude))) return undefined;
  for (const col of ADJ_COLUMNS) for (const c of CASES) if (c !== 'W' && has(col, c)) return c;
  return undefined;
}

/** Введённая форма — того же падежа, но другого рода/числа (ошибка согласования). */
export function isAdjAgreementError(adj: Adjective, form: string, column: AdjColumn, c: Case): boolean {
  const g = normalize(form);
  return ADJ_COLUMNS.some((col) => col !== column && adjColumnForms(adj, col, c).some((f) => normalize(f) === g));
}
