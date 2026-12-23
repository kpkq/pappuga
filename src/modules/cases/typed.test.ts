import { describe, expect, it } from 'vitest';
import { checkTyped, stripDiacritics } from './answer';
import { candidateCells, gradeDecline, isOtherNumberForm, lexemeFormContext, makeDeclineExercise } from './decline';
import {
  buildExercises,
  countAvailable,
  DEFAULT_SETTINGS,
  normalizePos,
  gradeTypeForm,
  makeExercise,
  numberSlip,
  type DeclineExercise,
  type PronounExercise,
  type TypeFormExercise,
} from './exercises';
import { candidatePronounPrompts, gradePronoun, makePronounExercise } from './pronounExercises';
import { bankForTest } from './testData';

const bank = bankForTest();
const lex = (lemma: string) => bank.lexemes.find((l) => l.lemma === lemma)!;
const pron = (lemma: string) => bank.pronouns.find((p) => p.lemma === lemma)!;

describe('checkTyped', () => {
  it('регистр и пробелы не важны, диакритика важна', () => {
    expect(checkTyped(['kotem'], '  Kotem ').correct).toBe(true);
    expect(checkTyped(['księdza'], 'ksiedza')).toEqual({ correct: false, diacriticOnly: true, typo: false });
    expect(checkTyped(['księdza'], 'księdzu')).toEqual({ correct: false, diacriticOnly: false, typo: false });
    expect(checkTyped(['rękami', 'rękoma'], 'rękoma').correct).toBe(true);
    expect(checkTyped(['x'], '').diacriticOnly).toBe(false);
  });
  it('stripDiacritics', () => {
    expect(stripDiacritics('źdźbło ąę')).toBe('zdzblo ae');
  });
});

describe('decline', () => {
  it('пропускает M ед. ч. и W мн. ч., уважает фильтры', () => {
    const cells = candidateCells(bank.lexemes, { cases: [], onlyExceptions: false });
    expect(cells.some((c) => c.case === 'M' && c.number === 'sg')).toBe(false);
    expect(cells.some((c) => c.case === 'W' && c.number === 'pl')).toBe(false);
    // 12 клеток у слова с мн. ч., 6 — у слова без мн. ч. (czas, świat)
    const expected = bank.lexemes.reduce((n, l) => n + (l.forms.pl ? 12 : 6), 0);
    expect(cells).toHaveLength(expected);
    const exc = candidateCells(bank.lexemes, { cases: ['N'], onlyExceptions: true });
    expect(exc.every((c) => c.lexeme.exception && c.case === 'N')).toBe(true);
  });

  it('слова без мн. ч. спрашиваются только в ед. ч.', () => {
    const czas = lex('czas');
    expect(czas.forms.pl).toBeUndefined();
    const cells = candidateCells([czas], { cases: [], onlyExceptions: false });
    expect(cells).toHaveLength(6);
    expect(cells.every((c) => c.number === 'sg')).toBe(true);
    expect(candidateCells([czas], { cases: [], onlyExceptions: false, number: 'pl' })).toHaveLength(0);
  });

  it('фильтр «топ-N» берёт только частотные слова с rank ≤ N', () => {
    const top = candidateCells(bank.lexemes, { cases: [], onlyExceptions: false, topWords: 50 });
    const lemmas = new Set(top.map((c) => c.lexeme.lemma));
    expect(lemmas.size).toBe(50);
    expect(top.every((c) => c.lexeme.rank !== undefined && c.lexeme.rank <= 50)).toBe(true);
    // слова вне частотного списка — только в «все»
    const all = candidateCells(bank.lexemes, { cases: [], onlyExceptions: false, topWords: 0 });
    expect(all.some((c) => c.lexeme.rank === undefined)).toBe(true);
  });

  it('оценка: верно, другая клетка парадигмы, диакритика', () => {
    const ex = makeDeclineExercise({ lexeme: lex('przyjaciel'), case: 'N', number: 'pl' }, 'k');
    expect(gradeDecline(ex, 'przyjaciółmi')).toMatchObject({ correct: true, givenCategory: 'N' });
    const wrong = gradeDecline(ex, 'przyjaciół');
    expect(wrong).toMatchObject({ correct: false, givenCategory: 'D', expected: 'przyjaciółmi' });
    expect(gradeDecline(ex, 'przyjaciolmi')).toMatchObject({ correct: false, diacriticOnly: true });
    expect(ex.tags).toContain('exception');
    expect(ex.tags).toContain('mode:decline');
  });
});

describe('«Не то число» — переответить (§6)', () => {
  it('форма нужного падежа другого числа', () => {
    expect(isOtherNumberForm(lex('kot'), 'kotami', 'sg', 'N')).toBe(true);
    expect(isOtherNumberForm(lex('kot'), ' Kotem ', 'pl', 'N')).toBe(true);
    // верный ответ, другой падеж, мусор — нет
    expect(isOtherNumberForm(lex('kot'), 'kotem', 'sg', 'N')).toBe(false);
    expect(isOtherNumberForm(lex('kot'), 'kotom', 'sg', 'N')).toBe(false);
    expect(isOtherNumberForm(lex('kot'), 'kotx', 'sg', 'N')).toBe(false);
    expect(isOtherNumberForm(lex('kot'), '', 'sg', 'N')).toBe(false);
  });
  it('форма есть и в нужном числе (okna = Р. ед. = И. мн.) — не предлагаем', () => {
    expect(isOtherNumberForm(lex('okno'), 'okna', 'sg', 'M')).toBe(false);
    expect(isOtherNumberForm(lex('okno'), 'oknami', 'sg', 'N')).toBe(true);
  });
  it('numberSlip для «Просклоняй»', () => {
    const ex = makeDeclineExercise({ lexeme: lex('kot'), case: 'N', number: 'sg' }, 'k');
    expect(numberSlip(ex, 'kotami')).toBe(true);
    expect(numberSlip(ex, 'kotem')).toBe(false);
    expect(numberSlip(ex, 'kotom')).toBe(false);
  });
});

describe('pronouns', () => {
  it('Ms только после предлога, M не спрашиваем', () => {
    const ps = candidatePronounPrompts(bank.pronouns, { cases: [] });
    expect(ps.some((p) => p.case === 'M')).toBe(false);
    expect(ps.some((p) => p.case === 'Ms' && p.context === 'plain')).toBe(false);
    expect(ps).toHaveLength(bank.pronouns.length * 9);
  });

  it('принимает краткую и полную форму без предлога, n-форму после предлога', () => {
    const plain = makePronounExercise({ pronoun: pron('on'), case: 'C', context: 'plain' }, 'k');
    expect(gradePronoun(plain, 'mu').correct).toBe(true);
    expect(gradePronoun(plain, 'jemu').correct).toBe(true);
    expect(plain.tags).toContain('rule:pron_short_long');

    const prep = makePronounExercise({ pronoun: pron('on'), case: 'D', context: 'prep' }, 'k');
    expect(prep.frame).toBe('Mama idzie do ___.');
    const d = gradePronoun(prep, 'jego');
    expect(d).toMatchObject({ correct: false, givenCategory: 'D' }); // тот же падеж, но без n-
    expect(gradePronoun(prep, 'nim').givenCategory).toBe('N');
    expect(prep.tags).toContain('rule:pron_after_prep');
  });

  it('się: свои шаблоны, нет Mianownika, подходит к любому числу', () => {
    const sie = pron('się');
    const c = makePronounExercise({ pronoun: sie, case: 'C', context: 'plain' }, 'k');
    expect(c.frame).toBe('Kupiłam ___ nową sukienkę.');
    expect(gradePronoun(c, 'sobie').correct).toBe(true);
    const b = makePronounExercise({ pronoun: sie, case: 'B', context: 'plain' }, 'k');
    expect(gradePronoun(b, 'się').correct).toBe(true);
    expect(gradePronoun(b, 'siebie').correct).toBe(true);
    const n = makePronounExercise({ pronoun: sie, case: 'N', context: 'prep' }, 'k');
    expect(n.frame).toContain('ze ___');
    expect(gradePronoun(n, 'sobą').correct).toBe(true);
    expect(n.tags).toContain('pron-reflexive');
    expect(n.tags).not.toContain('rule:pron_after_prep');
    const pl = candidatePronounPrompts(bank.pronouns, { cases: [], number: 'pl' });
    expect(pl.some((p) => p.pronoun.lemma === 'się')).toBe(true);
    expect(pl.some((p) => p.pronoun.lemma === 'ja')).toBe(false);
  });

  it('ze mną', () => {
    const ex = makePronounExercise({ pronoun: pron('ja'), case: 'N', context: 'prep' }, 'k');
    expect(ex.frame).toContain('ze ___');
  });
});

describe('type-form', () => {
  it('проверяет ввод и определяет падеж ошибки', () => {
    const [ex] = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'], rules: ['location_loc'], count: 30 }).filter(
      (e) => e.mode === 'type-form' && e.slot.lemma === 'stół',
    ) as TypeFormExercise[];
    expect(gradeTypeForm(ex, 'stole', bank.lexemes)).toMatchObject({ correct: true, givenCategory: 'Ms' });
    expect(gradeTypeForm(ex, 'stół', bank.lexemes)).toMatchObject({ correct: false, givenCategory: 'B' });
    expect(gradeTypeForm(ex, 'stołowi', bank.lexemes)).toMatchObject({ correct: false, givenCategory: 'C' }); // из словаря
    expect(gradeTypeForm(ex, 'stolem', bank.lexemes).givenCategory).toBeUndefined();
  });
});

describe('варианты ответа и род у местоимений', () => {
  const ex = (lemma: string, rule: string, answer: string) => {
    const s = bank.sentences.find((x) => x.slots[0].rule === rule && x.slots[0].lemma === lemma && x.slots[0].answer === answer)!;
    return makeExercise(s, 0, 'type-form', () => 0.5) as TypeFormExercise;
  };

  it('другой верный вариант из того же предложения засчитывается', () => {
    const e = ex('banan', 'acc_inanimate_a', 'banana');
    expect(gradeTypeForm(e, 'banana', bank.lexemes).correct).toBe(true);
    expect(gradeTypeForm(e, 'banan', bank.lexemes).correct).toBe(true);
    expect(gradeTypeForm(e, 'bananem', bank.lexemes)).toMatchObject({ correct: false, givenCategory: 'N' });
    // ząb — только как в Mianowniku
    expect(gradeTypeForm(ex('ząb', 'acc_inanimate_a', 'ząb'), 'zęba', bank.lexemes).correct).toBe(false);
  });

  it('te вместо ci, dwa вместо dwaj — ошибка рода, а не падежа', () => {
    for (const [e, given] of [
      [ex('ten', 'det_pl_gender', 'ci'), 'te'],
      [ex('dwa', 'num_pl_gender', 'dwaj'), 'dwa'],
      [ex('wysoki', 'adj_pl_gender', 'wysocy'), 'wysokie'],
    ] as const) {
      const a = gradeTypeForm(e, given, bank);
      expect(a.correct).toBe(false);
      expect(a.givenCategory).toBeUndefined();
      expect(a.tags).toContain('error-kind:agreement');
    }
    expect(gradeTypeForm(ex('ten', 'det_pl_gender', 'ci'), 'tych', bank)).toMatchObject({ correct: false, givenCategory: 'D' });
  });
});

describe('buildExercises для новых режимов', () => {
  it('decline и pronouns', () => {
    const d = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['decline'], count: 15 }) as DeclineExercise[];
    expect(d).toHaveLength(15);
    expect(d.every((e) => e.mode === 'decline' && e.accepted.length > 0)).toBe(true);
    const p = buildExercises(bank, { ...DEFAULT_SETTINGS, modes: ['pronouns'], count: 15 }) as PronounExercise[];
    expect(p.every((e) => e.mode === 'pronouns' && e.frame.includes('___'))).toBe(true);
  });

  it('countAvailable и фильтр частей речи', () => {
    const slotsOf = (pos: string[]) => bank.sentences.flatMap((s) => s.slots).filter((sl) => pos.includes(sl.pos)).length;
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['pron'] })).toBe(slotsOf(['pron']));
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['noun'] })).toBe(slotsOf(['noun']));
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['noun', 'pron'] })).toBe(slotsOf(['noun', 'pron']));
    // ничего не выбрано — все слоты, в том числе числительные; пара «прил. + сущ.» — одно задание
    const paired = bank.sentences.flatMap((s) => s.slots).filter((sl) => sl.pos === 'adj' && sl.agreesWith !== undefined).length;
    expect(countAvailable(bank, DEFAULT_SETTINGS)).toBe(bank.sentences.flatMap((s) => s.slots).length - paired);
    // сущ. + прил. — все существительные (пара — одно задание) и прилагательные без существительного (coś nowego);
    // «Только словосочетания» — только пары
    const loneAdj = slotsOf(['adj']) - paired;
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['noun', 'adj'] })).toBe(slotsOf(['noun']) + loneAdj);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pairsOnly: true })).toBe(paired);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['adj'], pairsOnly: true })).toBe(paired);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, pos: ['noun', 'pron'], pairsOnly: true })).toBe(paired); // чипы при «Словосочетаниях» не учитываются;
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['pronouns'] })).toBe(bank.pronouns.length * 9);
  });

  it('части речи отключают режимы', () => {
    // «Местоимения» — только если выбраны местоимения (или ничего)
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['pronouns'], pos: ['noun'] })).toBe(0);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['pronouns'], pos: ['pron', 'adj'] })).toBeGreaterThan(0);
    // «Просклоняй» — только если выбраны существительные или прилагательные
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['decline'], pos: ['pron'] })).toBe(0);
    expect(countAvailable(bank, { ...DEFAULT_SETTINGS, modes: ['decline'], pos: ['noun'] })).toBeGreaterThan(0);
  });

  it('normalizePos: все три части речи = ничего не выбрано', () => {
    expect(normalizePos(['pron', 'noun', 'adj'])).toEqual([]);
    expect(normalizePos(['pron', 'noun'])).toEqual(['noun', 'pron']);
    expect(normalizePos(undefined)).toEqual([]);
  });
});

describe('опечатки', () => {
  const ctx = (lemma: string, n: 'sg' | 'pl') => lexemeFormContext(lex(lemma), n);
  it('буква в основе — опечатка, в изменяемой части — нет', () => {
    expect(checkTyped(['książkę'], 'ksiązkę', ctx('książka', 'sg')).typo).toBe(true);
    expect(checkTyped(['książkę'], 'książke', ctx('książka', 'sg')).typo).toBe(false);
    expect(checkTyped(['książkę'], 'ksiązke', ctx('książka', 'sg')).typo).toBe(false);
    // чередование ą/ę в основе — грамматика: pieniądze → pieniędzy
    expect(checkTyped(['pieniędzy'], 'pieniądzy', ctx('pieniądz', 'pl')).typo).toBe(false);
    expect(checkTyped(['samochodem'], 'samohodem', ctx('samochód', 'sg')).typo).toBe(true);
  });
  it('другая форма того же слова — не опечатка', () => {
    expect(checkTyped(['kotem'], 'kotom', ctx('kot', 'sg')).typo).toBe(false);
    expect(checkTyped(['kotem'], 'kota', ctx('kot', 'sg')).typo).toBe(false);
  });
  it('без форм слова (местоимения) опечаток не ищем', () => {
    expect(checkTyped(['niego'], 'nigo').typo).toBe(false);
  });
  it('«Просклоняй» пишет typo в попытку', () => {
    const cell = candidateCells(bank.lexemes, { cases: ['N'], onlyExceptions: false }).find(
      (c) => c.lexeme.lemma === 'samochód' && c.number === 'sg',
    )!;
    const ex = makeDeclineExercise(cell, 'k');
    expect(gradeDecline(ex, 'samohodem').typo).toBe(true);
    expect(gradeDecline(ex, 'samochodom').typo).toBeUndefined();
  });
});
