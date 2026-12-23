import { describe, expect, it } from 'vitest';
import {
  anchorNoun,
  candidateAdjGroups,
  findAdjCaseOfForm,
  gradeDecline,
  isAdjAgreementError,
  makeAdjDeclineExercise,
} from './decline';
import { readFileSync } from 'node:fs';
import { attemptOk, flatAttempts, type Attempt } from '../../core/types';
import { join } from 'node:path';
import {
  buildExercises,
  countAvailable,
  DEFAULT_SETTINGS,
  gradeChooseForm,
  gradeChooseFormPair,
  gradeTypeForm,
  makeExercise,
  makePairExercise,
  pairOrder,
  type ChooseFormExercise,
  type DeclineExercise,
  type PosFilter,
  type SentenceExercise,
  type TypeFormExercise,
} from './exercises';
import { bankForTest } from './testData';
import { adjColumn, adjForms, ADJ_COLUMNS, type Adjective } from './types';
import { validateAdjectives, validateSentences } from './validate';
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

describe('прилагательные в предложениях', () => {
  const withAdj = bank.sentences.filter((s) => s.slots.some((sl) => sl.pos === 'adj'));
  const loc = bank.sentences.find((s) => s.id === 'location_loc-003')!; // Mieszkam w {1} {0}. — dużym mieście

  it('слот-прилагательное согласован с существительным и сверен со словарём', () => {
    expect(withAdj.length).toBeGreaterThanOrEqual(50);
    expect(loc.text).toBe('Mieszkam w {1} {0}.');
    const adjSlot = loc.slots[1];
    expect(adjSlot).toMatchObject({ answer: 'dużym', pos: 'adj', agreesWith: 0, case: 'Ms', gender: 'n' });
    // у существительного слот 0 — ключ прогресса прежний
    expect(loc.slots[0].answer).toBe('mieście');
  });

  it('валидатор ловит неверную форму, чужой род дистрактора и рассогласование', () => {
    const rules = JSON.parse(readFileSync(join(import.meta.dirname, 'data', 'rules.json'), 'utf8'));
    const broken = structuredClone(loc);
    broken.slots[1].answer = 'duży';
    broken.slots[1].distractors[0] = { form: 'dużym', case: 'Ms', number: 'sg', gender: 'f' };
    broken.slots[1].case = 'N';
    const errors = validateSentences([broken], rules, adjectives).errors.join('\n');
    expect(errors).toContain('не та форма');
    expect(errors).toContain('не совпадает с существительным');
    expect(validateSentences([loc], rules, adjectives).errors).toEqual([]);
  });

  it('фильтр «Прилагательные» даёт только слоты-прилагательные; одно предложение — раз за подход', () => {
    const s = { ...DEFAULT_SETTINGS, modes: ['choose-form' as const], pos: ['adj' as const] };
    expect(countAvailable(bank, s)).toBe(withAdj.length);
    const exs = buildExercises(bank, { ...s, count: 30 }) as SentenceExercise[];
    expect(exs.every((e) => e.slot.pos === 'adj')).toBe(true);
    const both = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['choose-form'], count: 300 }) as SentenceExercise[];
    const ids = both.map((e) => e.sentence.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ошибка согласования: не путаница падежей, а отдельный тег', () => {
    const ex = makeExercise(loc, 1, 'choose-form', () => 0.5) as ChooseFormExercise;
    const wrongGender = ex.options.find((o) => o.form === 'dużej')!;
    const d = gradeChooseForm(ex, wrongGender);
    expect(d.correct).toBe(false);
    expect(d.givenCategory).toBeUndefined();
    expect(d.tags).toContain('error-kind:agreement');
    const wrongCase = ex.options.find((o) => !o.correct && o.gender === undefined)!;
    expect(gradeChooseForm(ex, wrongCase).givenCategory).toBe(wrongCase.case);

    const tf = makeExercise(loc, 1, 'type-form') as TypeFormExercise;
    const dict = { lexemes: bank.lexemes, adjectives };
    // dużej — Miejscownik ж. р.: падеж верный, род нет
    expect(gradeTypeForm(tf, 'dużej', dict).tags).toContain('error-kind:agreement');
    expect(gradeTypeForm(tf, 'dużego', dict).givenCategory).toBe('D');
    expect(gradeTypeForm(tf, 'dużym', dict).correct).toBe(true);
  });
});

describe('пара «прилагательное + существительное» одним заданием', () => {
  const loc = bank.sentences.find((s) => s.id === 'location_loc-003')!; // Mieszkam w {1} {0}. — dużym mieście
  const dict = { lexemes: bank.lexemes, adjectives };

  it('при обеих частях речи пара — одно задание, при одной — как раньше', () => {
    const both = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'], count: 300 }) as SentenceExercise[];
    expect(both.some((e) => e.pair)).toBe(true);
    // прилагательное при существительном — только внутри пары; отдельно — лишь coś nowego
    expect(both.every((e) => e.slot.pos !== 'adj' || e.slot.agreesWith === undefined)).toBe(true);
    const nouns = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'], pos: ['noun'], count: 300 }) as SentenceExercise[];
    expect(nouns.some((e) => e.pair)).toBe(false);
  });

  it('чип «Словосочетания» — только пары', () => {
    const pos: PosFilter[] = ['adj', 'pron'];
    for (const mode of ['type-form', 'choose-form', 'find-error', 'choose-case'] as const) {
      const exs = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: [mode], pos, pairsOnly: true, count: 300 }) as SentenceExercise[];
      expect(exs.length).toBeGreaterThan(50);
      expect(exs.every((e) => e.sentence.slots.some((sl) => sl.pos === 'adj'))).toBe(true);
      expect(exs.every((e) => e.slot.pos === 'noun' || mode === 'find-error')).toBe(true);
      if (mode !== 'find-error' && mode !== 'choose-case') expect(exs.every((e) => e.pair)).toBe(true);
    }
    const dec = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['decline', 'pronouns'], pos, pairsOnly: true, count: 50 }) as DeclineExercise[];
    expect(dec.every((e) => e.adjective && e.phrase)).toBe(true);
    // без переключателя сущ. + прил. — и пары, и предложения без прилагательного
    const all = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'], pos: ['noun', 'adj'], count: 300 }) as SentenceExercise[];
    expect(all.some((e) => e.pair) && all.some((e) => !e.pair)).toBe(true);
  });

  it('«Впиши форму»: оба слова в порядке предложения, по попытке на слово', () => {
    const ex = makePairExercise(loc, 0, 1, 'type-form') as TypeFormExercise;
    expect(pairOrder(ex)).toEqual(['adj', 'noun']);
    const ok = gradeTypeForm(ex, 'dużym mieście', dict);
    expect(ok.correct).toBe(true);
    expect(ok.slot).toBe(0);
    expect(ok.parts).toHaveLength(1);
    expect(ok.parts![0]).toMatchObject({ slot: 1, correct: true, given: 'dużym' });
    // прилагательное другого рода, существительное верно
    const half = gradeTypeForm(ex, 'dużej mieście', dict);
    expect(half.correct).toBe(true);
    expect(half.parts![0].correct).toBe(false);
    expect(half.parts![0].tags).toContain('error-kind:agreement');
    // одно слово — второе считается невписанным
    const one = gradeTypeForm(ex, 'dużym', dict);
    expect(one.parts![0].correct).toBe(true);
    expect(one).toMatchObject({ correct: false, given: '' });
  });

  it('«Выбери форму»: 4 разных словосочетания, проверка по каждому слову', () => {
    const ex = makePairExercise(loc, 0, 1, 'choose-form', () => 0.3) as ChooseFormExercise;
    const opts = ex.pairOptions!;
    expect(opts).toHaveLength(4);
    expect(new Set(opts.map((o) => `${o.adj.form} ${o.noun.form}`)).size).toBe(4);
    const agree = opts.find((o) => !o.adj.correct && o.noun.correct && o.adj.gender);
    expect(agree).toBeDefined();
    const d = gradeChooseFormPair(ex, agree!);
    expect(d.correct).toBe(true);
    expect(d.parts![0].correct).toBe(false);
    expect(d.parts![0].tags).toContain('error-kind:agreement');
  });

  it('«Просклоняй»: «nowy dom → Ms» — вводятся оба слова', () => {
    const g = candidateAdjGroups([adj('duży')], { ...noFilter, cases: ['Ms'], number: 'sg' }).find((x) => x.forms[0] === 'dużej')!;
    const ex = makeAdjDeclineExercise(g, bank.lexemes, () => 0, 'k', true);
    expect(ex.phrase).toBeDefined();
    const noun = ex.phrase!.accepted[0];
    const d = gradeDecline(ex, `dużej ${noun}`);
    expect(d.correct).toBe(true);
    expect(d.parts![0]).toMatchObject({ correct: true, itemId: ex.phrase!.itemId, mode: 'decline' });
    expect(gradeDecline(ex, 'dużej').parts![0].correct).toBe(false);
  });
});

describe('составной ответ в ядре', () => {
  it('attemptOk и flatAttempts', () => {
    const a = { correct: true, parts: [{ correct: false }] } as unknown as Attempt;
    expect(attemptOk(a)).toBe(false);
    expect(flatAttempts([a])).toHaveLength(2);
  });
});
