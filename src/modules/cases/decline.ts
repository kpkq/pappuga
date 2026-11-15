import type { AttemptDraft } from '../../core/session/useSession';
import { checkTyped, normalize } from './answer';
import type { DeclineExercise, SessionSettings } from './exercises';
import { CASES, NUMBERS, lexemeForms, type Case, type GNumber, type Lexeme } from './types';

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

export function gradeDecline(ex: DeclineExercise, given: string): AttemptDraft {
  const { correct, diacriticOnly } = checkTyped(ex.accepted, given);
  const givenCase = correct ? ex.case : findCaseOfForm(ex.lexeme, given, ex.number, ex.case);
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
  };
}
