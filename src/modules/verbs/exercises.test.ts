import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import {
  buildVerbExercises,
  cellForms,
  cellsOf,
  condHard,
  confusableCells,
  DEFAULT_VERB_SETTINGS,
  gradeChoice,
  gradeIdentify,
  gradeTable,
  gradeTyped,
  impHard,
  isHard,
  makeIdOptions,
  makeOptions,
  registerSentences,
  registerVerbs,
  stateKey,
  tableCells,
  verbStates,
  type VerbExercise,
} from './exercises';
import { JESC, NO_IMP, PISAC, ZAMKNAC, ZAMYKAC } from './testData';

registerVerbs([PISAC, ZAMKNAC, ZAMYKAC, JESC]);
import { validateVerbs, validateVerbSentences } from './validate';

const seeded =
  (seed = 1) =>
  () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

const ex = (cell: VerbExercise['cell'], mode: VerbExercise['mode'] = 'conjugate', lemma = PISAC.lemma): VerbExercise => ({
  key: 'k',
  mode,
  lemma,
  cell,
});

describe('клетки', () => {
  it('повелительное — 5 клеток, условное — 13', () => {
    expect(cellsOf(PISAC, ['imp'])).toHaveLength(5);
    expect(cellsOf(PISAC, ['cond'])).toHaveLength(13);
  });
  it('без повелительного — только условное и gdyby', () => {
    expect(cellsOf(NO_IMP)).toHaveLength(26);
  });
  it('запрет — только у сов. вида с парой', () => {
    expect(cellsOf(ZAMKNAC, ['neg'])).toEqual(['neg:2sg', 'neg:2pl']);
    expect(cellsOf(ZAMYKAC, ['neg'])).toEqual([]);
    expect(cellsOf(PISAC, ['neg'])).toEqual([]);
  });
  it('соседние клетки условного: другой род, мн. ч., другое лицо', () => {
    expect(confusableCells('cond:1sg:f')).toEqual(['cond:1sg:m', 'cond:1pl:other', 'cond:2sg:f']);
    expect(confusableCells('cond:3pl:m-pers')).toEqual(['cond:3pl:other', 'cond:3sg:m', 'cond:1pl:m-pers']);
  });
});

describe('составные формы', () => {
  it('вежливое: niech pan / pani / państwo и proszę + инфинитив', () => {
    expect(cellForms(ZAMKNAC, 'pol:pan')).toEqual(['niech pan zamknie', 'proszę zamknąć']);
    expect(cellForms(ZAMKNAC, 'pol:państwo')[0]).toBe('niech państwo zamkną');
    expect(gradeTyped(ZAMKNAC, ex('pol:pani', 'conjugate', 'zamknąć'), 'proszę zamknąć').correct).toBe(true);
  });
  it('запрет — nie + повелительное пары; сов. вид — ловушка', () => {
    expect(cellForms(ZAMKNAC, 'neg:2sg')).toEqual(['nie zamykaj']);
    const d = gradeTyped(ZAMKNAC, ex('neg:2sg', 'conjugate', 'zamknąć'), 'nie zamknij');
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBe('negpf:2sg');
  });
  it('gdyby + окончание + прошедшее', () => {
    expect(cellForms(JESC, 'gdyby:1sg:f')).toEqual(['gdybym jadła']);
    expect(cellForms(JESC, 'gdyby:2pl:m-pers')).toEqual(['gdybyście jedli']);
    expect(cellForms(JESC, 'gdyby:3sg:n')).toEqual(['gdyby jadło']);
    expect(gradeTyped(JESC, ex('gdyby:1sg:f', 'conjugate', 'jeść'), 'gdyby jadłabym').givenCategory).toBe('gdybyx:1sg:f');
  });
});

describe('трудные формы', () => {
  it('повелительное: трудное, если не равно форме «oni» без -ą / -ią', () => {
    expect(impHard(PISAC)).toBe(false); // piszą → pisz
    expect(impHard(JESC)).toBe(false); // jedzą → jedz
    expect(impHard(ZAMKNAC)).toBe(true); // zamkną → zamknij
    expect(isHard(ZAMKNAC, 'neg:2sg')).toBe(false); // запрет — по форме пары: zamykają → zamykaj
  });
  it('условное: jadł, zamknęła — трудные, pisała — нет', () => {
    expect(condHard(PISAC, '1sg:f')).toBe(false);
    expect(condHard(JESC, '1sg:m')).toBe(true);
    expect(condHard(ZAMKNAC, '1sg:m')).toBe(false);
    expect(condHard(ZAMKNAC, '1sg:f')).toBe(true);
    expect(isHard(ZAMKNAC, 'gdyby:3pl:m-pers')).toBe(true);
  });
});

describe('проверка ввода', () => {
  it('верно, без учёта регистра и пробелов', () => {
    const d = gradeTyped(PISAC, ex('imp:2pl'), '  Piszcie ');
    expect(d.correct).toBe(true);
    expect(d.itemId).toBe('verb:pisać:imp:2pl');
    expect(d.tags).toEqual(expect.arrayContaining(['module:verbs', 'mood:imp', 'person:2', 'number:pl', 'aspect:impf']));
  });
  it('niech вводится вместе с формой', () => {
    expect(gradeTyped(PISAC, ex('imp:3sg'), 'niech pisze').correct).toBe(true);
    expect(gradeTyped(PISAC, ex('imp:3sg'), 'pisze').correct).toBe(false);
  });
  it('другая клетка таблицы — givenCategory, не опечатка', () => {
    const d = gradeTyped(PISAC, ex('cond:1sg:f'), 'pisałbym');
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBe('cond:1sg:m');
    expect(d.typo).toBeUndefined();
    expect(d.tags).toContain('gender:f');
  });
  it('форма настоящего вместо повелительного', () => {
    expect(gradeTyped(PISAC, ex('imp:2sg'), 'piszesz').givenCategory).toBe('pres:2sg');
  });
  it('диакритика — ошибка с пометкой', () => {
    const d = gradeTyped(PISAC, ex('cond:1sg:f'), 'pisalabym');
    expect(d.correct).toBe(false);
    expect(d.diacriticOnly).toBe(true);
  });
  it('опечатка в основе засчитывается, в окончании — нет', () => {
    expect(gradeTyped(PISAC, ex('cond:1pl:m-pers'), 'psialibyśmy').typo).toBe(true);
    expect(gradeTyped(PISAC, ex('cond:1pl:m-pers'), 'pisalibyśmi').typo).toBeUndefined();
  });
});

describe('«Выбери форму»', () => {
  it('4 разных варианта, среди них ответ', () => {
    for (const [v, cell] of [ZAMKNAC, JESC].flatMap((v) => cellsOf(v).map((c) => [v, c] as const))) {
      const opts = makeOptions(v, cell, seeded(3));
      expect(opts).toHaveLength(4);
      expect(new Set(opts.map((o) => o.form)).size).toBe(4);
      expect(opts.filter((o) => o.cell === cell)).toHaveLength(1);
    }
  });
  it('выбор дистрактора пишет его клетку', () => {
    const d = gradeChoice(PISAC, ex('imp:2sg', 'choose-form'), {
      form: 'piszcie',
      cell: 'imp:2pl',
    });
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBe('imp:2pl');
    expect(d.tags).toContain('skill:choice');
  });
});

describe('«Определи форму» и «Заполни таблицу»', () => {
  it('подписи с той же формой в варианты не берутся', () => {
    // у pisać imp:3sg «niech pisze», pres:3sg «pisze» — разные формы, а 3sg:m / 3pl:… совпадений нет
    for (const cell of cellsOf(PISAC, ['imp', 'cond'])) {
      const opts = makeIdOptions(PISAC, cell, seeded(4));
      expect(opts).toHaveLength(4);
      expect(opts.filter((c) => gradeIdentify(PISAC, ex(cell, 'identify'), c).correct)).toEqual([cell]);
    }
  });
  it('таблица: повелительное 5 клеток, условное одного рода 6; каждая клетка — попытка', () => {
    expect(tableCells(PISAC, 'imp:1pl')).toHaveLength(5);
    expect(tableCells(PISAC, 'cond:2pl:other')).toEqual([
      'cond:1sg:f',
      'cond:2sg:f',
      'cond:3sg:f',
      'cond:1pl:other',
      'cond:2pl:other',
      'cond:3pl:other',
    ]);
    const table = tableCells(PISAC, 'imp:2sg');
    const d = gradeTable(PISAC, { ...ex(table[0], 'table'), table }, ['pisz', 'niech pisze', 'piszmy', 'piszecie', 'niech piszą']);
    expect(d.correct).toBe(true);
    expect(d.parts).toHaveLength(4);
    expect(d.parts!.map((p) => p.correct)).toEqual([true, true, false, true]);
    expect(d.parts![2].givenCategory).toBe('pres:2pl');
  });
});

describe('подбор', () => {
  const att = (cell: string, correct: boolean, ts: number): Attempt => ({
    id: `${cell}${ts}`,
    ts,
    module: 'verbs',
    mode: 'conjugate',
    itemId: `verb:pisać:${cell}`,
    correct,
    expected: '',
    given: '',
    tags: [],
    ms: 0,
  });

  const CONJ = { ...DEFAULT_VERB_SETTINGS, modes: ['conjugate' as const] };

  it('один режим — виды форм вперемешку', () => {
    const exs = buildVerbExercises([ZAMKNAC, PISAC, JESC], { ...CONJ, count: 30 }, seeded(5));
    expect(exs).toHaveLength(30);
    expect(exs.every((e) => e.mode === 'conjugate')).toBe(true);
    expect(new Set(exs.map((e) => e.cell.split(':')[0])).size).toBe(5);
  });
  it('несколько режимов — чередуются поровну, клетка глагола не повторяется', () => {
    const exs = buildVerbExercises([ZAMKNAC, PISAC, JESC], { ...CONJ, modes: ['conjugate', 'choose-form'], count: 30 }, seeded(5));
    expect(exs.filter((e) => e.mode === 'conjugate')).toHaveLength(15);
    expect(new Set(exs.map((e) => `${e.lemma}:${e.cell}`)).size).toBe(30);
  });
  it('«Определи форму» — только повелительное и условное; «Заполни таблицу» — 3 таблицы на глагол', () => {
    const id = buildVerbExercises([ZAMKNAC], { ...CONJ, modes: ['identify'], count: 30 }, seeded(5));
    expect(id.every((e) => ['imp', 'cond'].includes(e.cell.split(':')[0]))).toBe(true);
    const tables = buildVerbExercises([ZAMKNAC, PISAC], { ...CONJ, modes: ['table'], count: 30 }, seeded(5));
    expect(tables).toHaveLength(6);
    expect(tables.every((e) => e.table && e.table.length >= 5)).toBe(true);
  });
  it('«Только трудные формы»', () => {
    const exs = buildVerbExercises([PISAC, JESC], { ...CONJ, hard: true, count: 30 }, seeded(6));
    expect(exs.length).toBeGreaterThan(0);
    expect(exs.every((e) => isHard(e.lemma === 'jeść' ? JESC : PISAC, e.cell))).toBe(true);
  });

  it('топ-N отсекает глаголы без rank и дальше N', () => {
    expect(buildVerbExercises([{ ...PISAC, rank: undefined }], { ...CONJ, top: 50 })).toHaveLength(0);
    expect(buildVerbExercises([{ ...PISAC, rank: undefined }], { ...CONJ, top: 0 }).length).toBeGreaterThan(0);
  });

  it('«Ошибки» — клетки с неверным ответом, статус по навыку ввода', () => {
    const now = Date.now();
    const states = verbStates([att('imp:2sg', false, now - 1000), att('imp:2pl', true, now - 1000)], now);
    expect(states.get(stateKey('conjugate', 'pisać', 'imp:2sg'))?.status).toBe('error');
    const exs = buildVerbExercises([PISAC], { ...CONJ, pool: 'errors' }, seeded(2), states, { now });
    expect(exs.map((e) => [e.cell, e.mode])).toEqual([['imp:2sg', 'conjugate']]);
  });
});

describe('валидатор', () => {
  it('тестовый глагол проходит', () => {
    expect(validateVerbs([PISAC, NO_IMP, ZAMKNAC, ZAMYKAC]).errors).toEqual([]);
  });
  it('пара должна быть в списке и другого вида', () => {
    expect(validateVerbs([ZAMKNAC]).errors).toHaveLength(1);
    expect(validateVerbs([ZAMKNAC, { ...ZAMYKAC, aspect: 'pf' }]).errors.some((e) => e.includes('того же вида'))).toBe(true);
  });
  it('пустая клетка и повтор леммы — ошибки', () => {
    const bad = { ...PISAC, cond: { ...PISAC.cond, '1sg:f': '' } };
    const errs = validateVerbs([PISAC, bad]).errors;
    expect(errs.some((e) => e.includes('повтор леммы'))).toBe(true);
    expect(errs.some((e) => e.includes('cond 1sg:f'))).toBe(true);
  });
  it('у 3 лица повелительного нужен niech', () => {
    expect(validateVerbs([{ ...PISAC, imp: { ...PISAC.imp, '3sg': 'pisze' } }]).errors).toHaveLength(1);
  });
});

describe('доля видов заданий', () => {
  it('повелительное не тонет в условном', () => {
    const exs = buildVerbExercises([ZAMKNAC, PISAC, JESC], { ...DEFAULT_VERB_SETTINGS, modes: ['conjugate'], pool: 'all', count: 20 }, seeded(9));
    const imp = exs.filter((e) => ['imp', 'pol', 'neg'].includes(e.cell.split(':')[0])).length;
    expect(imp).toBeGreaterThanOrEqual(7);
  });
});

describe('«В предложении»', () => {
  const SENTS = [
    { id: 's1', text: 'Kasiu, {0} okno, bo jest zimno!', ru: 'Кася, закрой окно — холодно!', lemma: 'zamknąć', cell: 'imp:2sg', clue: ['Kasiu'] },
    { id: 's2', text: 'Kasiu, {0} okna, jest gorąco!', ru: 'Кася, не закрывай окно — жарко!', lemma: 'zamknąć', cell: 'neg:2sg', clue: ['Kasiu'] },
    { id: 's3', text: 'Gdybym była głodna, {0} wszystko.', ru: 'Если бы я была голодна, я бы съела всё.', lemma: 'jeść', cell: 'cond:1sg:f', clue: ['była'] },
  ];
  it('ответ — форма клетки; попытка — своя, с тегом предложения', () => {
    registerSentences(SENTS);
    const e = { key: 'k', mode: 'sentence' as const, lemma: 'zamknąć', cell: 'neg:2sg' as const, sentence: 's2' };
    const d = gradeTyped(ZAMKNAC, e, 'Nie zamykaj');
    expect(d.correct).toBe(true);
    expect(d.itemId).toBe('verb-sentence:s2');
    expect(d.tags).toEqual(expect.arrayContaining(['skill:context', 'sentence:s2', 'kind:neg']));
    expect(gradeTyped(ZAMKNAC, e, 'nie zamknij').givenCategory).toBe('negpf:2sg');
  });
  it('режим «В предложении» — все предложения, топ-N к ним не применяется', () => {
    registerSentences(SENTS);
    const exs = buildVerbExercises([PISAC, JESC, ZAMKNAC], { ...DEFAULT_VERB_SETTINGS, modes: ['sentence'], top: 1, count: 9 }, seeded(7));
    expect(exs.map((e) => e.sentence).sort()).toEqual(['s1', 's2', 's3']);
  });
  it('валидатор: клетка без формы, подсказки нет в тексте, два пропуска', () => {
    const verbs = [PISAC, JESC, ZAMKNAC, ZAMYKAC];
    expect(validateVerbSentences(SENTS, verbs).errors).toEqual([]);
    const bad = [
      { ...SENTS[0], id: 'b1', text: 'Kasiu, {0} {0}!', cell: 'neg:2sg' },
      { ...SENTS[1], id: 'b2', lemma: 'pisać', clue: ['Ola'] },
    ];
    const errs = validateVerbSentences(bad, verbs).errors;
    expect(errs.some((x) => x.includes('b1') && x.includes('{0}'))).toBe(true);
    expect(errs.some((x) => x.includes('нет формы neg:2sg'))).toBe(true);
    expect(errs.some((x) => x.includes('«Ola»'))).toBe(true);
    registerSentences([]);
  });
});
