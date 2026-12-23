import { describe, expect, it } from 'vitest';
import type { AttemptDraft } from '../../core/session/useSession';
import type { Attempt } from '../../core/types';
import { confusionReport, confusionStats, confusionTasks, mixOf } from './confusionStats';
import { CONFUSIONS } from './confusions';
import { gradeChooseCase, gradeTypeForm, makeExercise, makePairExercise, type ChooseCaseExercise, type TypeFormExercise } from './exercises';
import { bankForTest } from './testData';

const bank = bankForTest();
const dict = { lexemes: bank.lexemes, adjectives: bank.adjectives };
const set = (id: string) => CONFUSIONS.find((c) => c.id === id)!;
const NOW = new Date(2026, 11, 23, 15).getTime();
const DAY = 86_400_000;

let n = 0;
/** Ответ из черновика — как в хранилище: части пары отдельными записями */
function stored(d: AttemptDraft, daysAgo = 0): Attempt[] {
  const id = `a${n++}`;
  const { parts, ...main } = d;
  const base = { ts: NOW - daysAgo * DAY, ms: 1000 };
  return [
    { ...main, ...base, id },
    ...(parts ?? []).map((p, i) => ({ ...p, ...base, id: `${id}-${i}`, partOf: id })),
  ] as Attempt[];
}

/** Слот правила с этой леммой */
function find(rule: string, lemma: string) {
  for (const s of bank.sentences) {
    const i = s.slots.findIndex((x) => x.rule === rule && x.lemma === lemma);
    if (i >= 0) return { s, i };
  }
  throw new Error(`нет слота ${rule} / ${lemma}`);
}
/** «Впиши форму»: настоящая проверка ответа */
function type(rule: string, lemma: string, given: string, daysAgo = 0): Attempt[] {
  const { s, i } = find(rule, lemma);
  return stored(gradeTypeForm(makeExercise(s, i, 'type-form') as TypeFormExercise, given, dict), daysAgo);
}
const mix = (id: string, a: Attempt[]) => {
  const c = set(id);
  return confusionTasks(a, c, dict)[0].mix;
};

describe('статистика «Частой путаницы»', () => {
  it('падежи сторон соответствуют данным, у каждой стороны есть название', () => {
    for (const c of CONFUSIONS) {
      for (const s of c.sides) expect(s.title, c.id).not.toBe('');
      for (const slot of bank.sentences.flatMap((s) => s.slots).filter((x) => c.rules.includes(x.rule)))
        expect(c.sides[c.sideOf(slot)].cases, `${c.id}: ${slot.rule} ${slot.answer}`).toContain(slot.case);
    }
  });

  it('форма другой стороны — путаница с направлением', () => {
    expect(mix('where', type('motion_acc', 'poczta', 'poczcie'))).toBe(1);
    expect(mix('to-jest', type('to_jest_nom', 'przyjaciel', 'przyjacielem'))).toBe(0);
  });

  it('форма двух падежей: Biernik узнаётся, хотя в ответе записан Mianownik', () => {
    // pod łóżkiem: łóżko — и Mianownik, и Biernik
    const a = type('prep_place_instr', 'łóżko', 'łóżko');
    expect(mix('where', a)).toBe(0);
    expect(mixOf(set('where'), 1, { ...a[0], givenCategory: 'M' }, dict)).toBe(0);
  });

  it('посторонний падеж, число и опечатка — не путаница набора', () => {
    expect(mix('where', type('motion_acc', 'poczta', 'poczty'))).toBe('other');
    const [a] = type('motion_acc', 'poczta', 'pocztę');
    expect(mixOf(set('where'), 0, { ...a, correct: false, given: 'pocztxę', typo: true }, dict)).toBe('spelling');
  });

  it('męskoosobowy: kotów вместо koty — форма для мужчин', () => {
    expect(mix('virile', type('acc_pl_virile', 'kot', 'kotów'))).toBe(0);
    expect(mix('virile', type('num_pl_gender', 'dwa', 'dwa'))).toBe(1); // dwaj studenci
  });

  it('окончания Biernika: вид ошибки вместо стороны', () => {
    expect(mix('acc-endings', type('acc_inanimate_a', 'Ford', 'Ford'))).toBe('base');
    expect(mix('acc-endings', type('acc_sg_special', 'pani', 'panię'))).toBe('e-ending');
  });

  it('«Определи падеж»: по выбранному падежу', () => {
    const { s, i } = find('motion_acc', 'poczta');
    const ex = makeExercise(s, i, 'choose-case') as ChooseCaseExercise;
    expect(mix('where', stored(gradeChooseCase(ex, 'Ms')))).toBe(1);
    expect(mix('where', stored(gradeChooseCase(ex, 'C')))).toBe('other');
  });

  it('пара — одно задание, неверное, если неверно любое слово', () => {
    const c = set('negation');
    const s = bank.sentences.find((x) => x.slots[1]?.agreesWith === 0 && x.slots.every((y) => y.rule === 'direct_object_acc'))!;
    const ex = makePairExercise(s, 0, 1, 'type-form') as TypeFormExercise;
    const wrong = stored(gradeTypeForm(ex, 'xxx yyy', dict));
    expect(wrong).toHaveLength(2);
    const r = confusionReport(c, confusionTasks(wrong, c, dict));
    expect(r.score).toEqual({ total: 1, correct: 0 });
    expect(r.other).toBe(1);
  });

  it('период, «было», недели и последние ошибки', () => {
    const many = (k: number, given: string, daysAgo: number) =>
      Array.from({ length: k }, () => type('motion_acc', 'poczta', given, daysAgo)).flat();
    const old = [...many(5, 'pocztę', 20), ...many(5, 'poczcie', 20)];
    const fresh = [...many(9, 'pocztę', 1), ...many(3, 'poczcie', 0)];
    const s = confusionStats([...old, ...fresh], set('where'), dict, NOW);
    expect(s.recent).toBe(true);
    expect(s.report.score).toEqual({ total: 12, correct: 9 });
    expect(s.before).toEqual({ total: 10, correct: 5 });
    expect(s.report.mixes).toEqual([{ side: 0, mix: 1, count: 3 }]);
    expect(s.report.traps[0]).toMatchObject({ wrong: 3, total: 12 });
    expect(s.weeks.map((w) => w.total)).toEqual([0, 10, 0, 12]);
    expect(s.mistakes).toHaveLength(3);

    const few = confusionStats([...old, ...many(2, 'pocztę', 0)], set('where'), dict, NOW);
    expect(few.recent).toBe(false);
    expect(few.report.score.total).toBe(12);
    expect(few.before).toBeUndefined();
  });
});
