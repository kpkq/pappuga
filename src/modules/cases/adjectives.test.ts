import { describe, expect, it } from 'vitest';
import {
  anchorNoun,
  candidateAdjGroups,
  findAdjCaseOfForm,
  gradeDecline,
  isAdjAgreementError,
  makeAdjDeclineExercise,
} from './decline';
import { buildExercises, countAvailable, DEFAULT_SETTINGS, type DeclineExercise } from './exercises';
import { bankForTest } from './testData';
import { adjColumn, adjForms, ADJ_COLUMNS, type Adjective } from './types';
import { validateAdjectives } from './validate';
import { REFERENCE_WORDS } from './ui/AdjectivesReference';

const bank = bankForTest();
const adjectives = bank.adjectives!;
const adj = (lemma: string) => adjectives.find((a) => a.lemma === lemma)!;
const noFilter = { cases: [], onlyExceptions: false };

describe('adjectives.json', () => {
  it('проходит валидатор', () => {
    expect(validateAdjectives(adjectives).errors).toEqual([]);
    expect(adjectives.length).toBeGreaterThanOrEqual(150);
  });

  it('формы из Викисловаря на месте (мужско-личное мн. ч. с чередованием)', () => {
    expect(adjForms(adj('dobry'), 'm-pers', 'pl', 'M')).toEqual(['dobrzy']);
    expect(adjForms(adj('wysoki'), 'm-pers', 'pl', 'M')).toEqual(['wysocy']);
    expect(adjForms(adj('polski'), 'm-pers', 'pl', 'M')).toEqual(['polscy']);
    expect(adjForms(adj('duży'), 'f', 'sg', 'Ms')).toEqual(['dużej']);
    expect(adjForms(adj('nowy'), 'm-anim', 'sg', 'B')).toEqual(['nowego']);
    expect(adjForms(adj('nowy'), 'm-inan', 'sg', 'B')).toEqual(['nowy']);
  });

  it('adjColumn: род и число существительного → столбец', () => {
    expect(adjColumn('m-pers', 'sg')).toBe('sg:m-anim');
    expect(adjColumn('m-inan', 'sg')).toBe('sg:m-inan');
    expect(adjColumn('m-pers', 'pl')).toBe('pl:m-pers');
    expect(adjColumn('m-anim', 'pl')).toBe('pl:other');
  });
});

describe('«Просклоняй» для прилагательных', () => {
  it('одинаковые клетки склеены, лемма и Wołacz не спрашиваются', () => {
    const groups = candidateAdjGroups([adj('nowy')], noFilter);
    const forms = groups.map((g) => g.forms.join('/'));
    expect(new Set(forms).size).toBe(forms.length);
    // nowy, nowego, nowemu, nowym, nowa, nowej, nową, nowe, nowi, nowych, nowymi
    expect(forms.sort()).toEqual(
      ['nowa', 'nowe', 'nowego', 'nowej', 'nowemu', 'nowi', 'nowy', 'nowych', 'nowym', 'nowymi', 'nową'].sort(),
    );
    expect(groups.flatMap((g) => g.cells).some((c) => c.case === 'W')).toBe(false);
    // «nowy» остаётся только как Biernik м. р. неодуш.
    expect(groups.find((g) => g.forms[0] === 'nowy')!.cells).toEqual([{ column: 'sg:m-inan', case: 'B' }]);
  });

  it('фильтры падежа, числа, топа и исключений', () => {
    const ms = candidateAdjGroups([adj('nowy')], { ...noFilter, cases: ['Ms'] });
    expect(ms.map((g) => g.forms[0]).sort()).toEqual(['nowej', 'nowych', 'nowym']);
    const pl = candidateAdjGroups([adj('nowy')], { ...noFilter, number: 'pl' });
    expect(pl.flatMap((g) => g.cells).every((c) => c.column.startsWith('pl'))).toBe(true);
    const top = candidateAdjGroups(adjectives, { ...noFilter, topWords: 50 });
    expect(new Set(top.map((g) => g.adjective.lemma)).size).toBe(50);
    expect(candidateAdjGroups(adjectives, { ...noFilter, onlyExceptions: true })).toHaveLength(0);
  });

  it('существительное-якорь нужного рода и числа', () => {
    for (const col of ADJ_COLUMNS)
      for (let i = 0; i < 20; i++) {
        const n = anchorNoun(bank.lexemes, col);
        expect(adjColumn(n.gender, col.startsWith('pl') ? 'pl' : 'sg')).toBe(col);
        if (col.startsWith('pl')) expect(n.forms.pl).toBeDefined();
      }
  });

  it('задание, проверка и ошибка согласования', () => {
    const g = candidateAdjGroups([adj('duży')], { ...noFilter, cases: ['Ms'], number: 'sg' }).find(
      (x) => x.forms[0] === 'dużej',
    )!;
    const ex = makeAdjDeclineExercise(g, bank.lexemes, () => 0, 'k');
    expect(ex.column).toBe('sg:f');
    expect(ex.lexeme.gender).toBe('f');
    expect(ex.tags).toContain('pos:adj');
    expect(ex.tags).toContain('lemma:duży');
    expect(gradeDecline(ex, 'dużej').correct).toBe(true);
    // dużym — тот же падеж, другой род: не путаница падежей, а согласование
    const wrongGender = gradeDecline(ex, 'dużym');
    expect(wrongGender.correct).toBe(false);
    expect(wrongGender.givenCategory).toBeUndefined();
    expect(isAdjAgreementError(adj('duży'), 'dużym', 'sg:f', 'Ms')).toBe(true);
    // dużą — другой падеж того же рода
    expect(gradeDecline(ex, 'dużą').givenCategory).toBe('B');
    expect(findAdjCaseOfForm(adj('duży'), 'xyz', 'sg:f', 'Ms')).toBeUndefined();
  });

  it('части речи в «Просклоняй»', () => {
    const settings = { ...DEFAULT_SETTINGS, modes: ['decline' as const] };
    const onlyAdj = buildExercises(bank, { ...settings, pos: ['adj'], count: 20 }) as DeclineExercise[];
    expect(onlyAdj).toHaveLength(20);
    expect(onlyAdj.every((e) => e.adjective && e.accepted.length > 0)).toBe(true);
    const onlyNoun = buildExercises(bank, { ...settings, pos: ['noun'], count: 20 }) as DeclineExercise[];
    expect(onlyNoun.every((e) => !e.adjective)).toBe(true);
    expect(countAvailable(bank, { ...settings, pos: [] })).toBe(
      countAvailable(bank, { ...settings, pos: ['noun'] }) + countAvailable(bank, { ...settings, pos: ['adj'] }),
    );
  });

  it('валидатор ловит дыру в таблице и чужую лемму', () => {
    const broken = structuredClone(adj('nowy')) as Adjective;
    delete (broken.forms['sg:f'] as Partial<Adjective['forms']['sg:f']>).D;
    broken.forms['sg:m-anim'].M = 'nowa';
    const errors = validateAdjectives([broken]).errors.join('\n');
    expect(errors).toContain('sg:f/D');
    expect(errors).toContain('≠ лемма');
  });
});

describe('справочник прилагательных', () => {
  it('все слова, на которые он ссылается, есть в данных', () => {
    for (const l of REFERENCE_WORDS.adjectives) expect(adjectives.some((a) => a.lemma === l)).toBe(true);
    for (const l of REFERENCE_WORDS.nouns) expect(bank.lexemes.some((x) => x.lemma === l)).toBe(true);
  });
});
