import { cellForms, KINDS, KIND_CELLS, registerVerbs, type CellId } from './exercises';
import {
  COND_CELLS,
  COPULA_ANSWERS,
  COPULA_RULES,
  IMP_CELLS,
  PAST_CELLS,
  PRES_CELLS,
  formsOf,
  type CopulaSentence,
  type FormValue,
  type Verb,
  type VerbSentence,
} from './types';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const WORD = /^[a-ząćęłńóśźż]+$/;
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** Форма — одно слово строчными польскими буквами; у повелительного 3 лица — «niech <слово>». */
function badForm(v: FormValue | undefined, niech = false): string | null {
  const list = formsOf(v);
  if (!list.length) return 'пусто';
  for (const f of list) {
    if (typeof f !== 'string') return 'не строка';
    const w = niech ? /^niech (.+)$/.exec(f)?.[1] : f;
    if (!w || !WORD.test(w)) return `«${f}»`;
  }
  return null;
}

/** Таблицы глаголов (SPEC §16.1): формы руками не правятся, проверяется только целостность. */
export function validateVerbs(verbs: Verb[]): ValidationResult {
  const errors: string[] = [];
  const lemmas = new Set<string>();
  const ranks = new Set<number>();
  verbs.forEach((v, i) => {
    const at = `verb ${v?.lemma ?? `#${i}`}`;
    const err = (m: string) => errors.push(`${at}: ${m}`);
    if (!isStr(v.lemma)) err('нет lemma');
    else if (lemmas.has(v.lemma)) err('повтор леммы');
    else lemmas.add(v.lemma);
    if (!isStr(v.translation)) err('нет перевода');
    if (v.aspect !== 'pf' && v.aspect !== 'impf') err(`неизвестный вид «${v.aspect}»`);
    if (v.rank !== undefined) {
      if (!Number.isInteger(v.rank) || v.rank < 1) err('rank должен быть целым ≥ 1');
      else if (ranks.has(v.rank)) err(`повтор rank ${v.rank}`);
      else ranks.add(v.rank);
    }
    for (const c of PRES_CELLS) {
      const b = badForm(v.pres?.[c]);
      if (b) err(`pres ${c}: ${b}`);
    }
    for (const c of PAST_CELLS) {
      const b = badForm(v.past?.[c]);
      if (b) err(`past ${c}: ${b}`);
    }
    for (const c of COND_CELLS) {
      const b = badForm(v.cond?.[c]);
      if (b) err(`cond ${c}: ${b}`);
    }
    if (v.imp)
      for (const [c, val] of Object.entries(v.imp)) {
        if (!(IMP_CELLS as readonly string[]).includes(c)) err(`imp: неизвестная клетка «${c}»`);
        else {
          const b = badForm(val, c.startsWith('3'));
          if (b) err(`imp ${c}: ${b}`);
        }
      }
  });
  // видовая пара — есть в списке, вид противоположный
  const byLemma = new Map(verbs.map((v) => [v.lemma, v]));
  for (const v of verbs) {
    if (v.pair === undefined) continue;
    const p = byLemma.get(v.pair);
    if (!p) errors.push(`verb ${v.lemma}: пары «${v.pair}» нет в списке`);
    else if (p.aspect === v.aspect) errors.push(`verb ${v.lemma}: пара «${v.pair}» того же вида`);
  }
  return { errors, warnings: [] };
}

export function verbsReport(verbs: Verb[]): string {
  const pf = verbs.filter((v) => v.aspect === 'pf').length;
  const noImp = verbs.filter((v) => !v.imp || !Object.keys(v.imp).length).length;
  const neg = verbs.filter((v) => v.aspect === 'pf' && v.pair).length;
  return `Глаголов: ${verbs.length} (в топе: ${verbs.filter((v) => v.rank).length}; сов. вид: ${pf}, несов.: ${verbs.length - pf}; без повелительного: ${noImp}; сов. с парой для запрета: ${neg})`;
}

const ALL_ASKED = new Set<string>(KINDS.flatMap((k) => KIND_CELLS[k]));
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Слово целиком (буквы вокруг — нет): «pan» не найдётся в «pani». */
const hasWord = (text: string, w: string) => new RegExp(`(^|[^\\p{L}])${escapeRe(w)}($|[^\\p{L}])`, 'iu').test(text);

/** Предложения (SPEC §16.2): ответ берётся из verbs.json по клетке — проверяем, что он есть. */
export function validateVerbSentences(sentences: VerbSentence[], verbs: Verb[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  registerVerbs(verbs);
  const byLemma = new Map(verbs.map((v) => [v.lemma, v]));
  const ids = new Set<string>();
  const texts = new Set<string>();
  for (const x of sentences) {
    const err = (m: string) => errors.push(`sentence ${x.id ?? '?'}: ${m}`);
    if (!isStr(x.id)) err('нет id');
    else if (ids.has(x.id)) err('повтор id');
    else ids.add(x.id);
    if (!isStr(x.text) || (x.text.match(/\{0\}/g) ?? []).length !== 1 || /\{[1-9]\}/.test(x.text)) err('в тексте нужен ровно один пропуск {0}');
    if (texts.has(x.text)) err('повтор текста');
    texts.add(x.text);
    if (!isStr(x.ru)) err('нет перевода');
    const v = byLemma.get(x.lemma);
    if (!v) err(`глагола «${x.lemma}» нет в verbs.json`);
    if (!ALL_ASKED.has(x.cell)) err(`неизвестная клетка «${x.cell}»`);
    else if (v && !cellForms(v, x.cell as CellId).length) err(`у «${x.lemma}» нет формы ${x.cell}`);
    if (!Array.isArray(x.clue) || !x.clue.length) err('нет подсказок clue');
    else for (const c of x.clue) if (!hasWord(x.text, c)) err(`подсказки «${c}» нет в тексте`);
    if (v && isStr(x.text)) {
      const answer = cellForms(v, x.cell as CellId)[0];
      if (answer && hasWord(x.text.replace('{0}', ''), answer)) warnings.push(`sentence ${x.id}: ответ «${answer}» уже есть в тексте`);
    }
  }
  return { errors, warnings };
}

export function sentencesReport(sentences: VerbSentence[]): string {
  const by: Record<string, number> = {};
  for (const x of sentences) {
    const k = x.cell.slice(0, x.cell.indexOf(':'));
    by[k] = (by[k] ?? 0) + 1;
  }
  return `Предложений с глаголами: ${sentences.length} (${Object.entries(by)
    .map(([k, n]) => `${k}: ${n}`)
    .join(', ')})`;
}

/** «jest / są» (SPEC §16.2): структура предложений; правильность ответа проверяет человек. */
export function validateCopula(list: CopulaSentence[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  const texts = new Set<string>();
  for (const x of list) {
    const err = (m: string) => errors.push(`copula ${x.id ?? '?'}: ${m}`);
    if (!isStr(x.id)) err('нет id');
    else if (ids.has(x.id)) err('повтор id');
    else ids.add(x.id);
    if (!isStr(x.text) || (x.text.match(/\{0\}/g) ?? []).length !== 1 || /\{[1-9]\}/.test(x.text)) err('в тексте нужен ровно один пропуск {0}');
    else if (texts.has(x.text)) err('повтор текста');
    else texts.add(x.text);
    if (!isStr(x.ru)) err('нет перевода');
    if (!COPULA_ANSWERS.includes(x.answer)) err(`неизвестный ответ «${x.answer}»`);
    if (!(COPULA_RULES as readonly string[]).includes(x.rule)) err(`неизвестное правило «${x.rule}»`);
    if (!isStr(x.word)) err('нет word');
    if (!Array.isArray(x.clue) || !x.clue.length) err('нет подсказок clue');
    else if (isStr(x.text)) for (const c of x.clue) if (!hasWord(x.text, c)) err(`подсказки «${c}» нет в тексте`);
    // связка уже стоит в тексте — задание подсказывает само себя
    if (isStr(x.text) && /(^|[^\p{L}])(jest|są)($|[^\p{L}])/iu.test(x.text.replace('{0}', ''))) warnings.push(`copula ${x.id}: в тексте уже есть jest / są`);
  }
  return { errors, warnings };
}

export function copulaReport(list: CopulaSentence[]): string {
  const by: Record<string, number> = {};
  for (const x of list) by[x.rule] = (by[x.rule] ?? 0) + 1;
  return `Предложений «jest / są»: ${list.length} (${Object.entries(by)
    .map(([k, n]) => `${k}: ${n}`)
    .join(', ')})`;
}
