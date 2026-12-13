import { describe, expect, it } from 'vitest';
import { levelThresholds } from '../../core/stats/levels';
import { INTERVAL_DAYS } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { registerSentences, registerVerbs, verbStates } from './exercises';
import { confusions, modeItems, numberGender, problemForms, verbHistory, verbLevels } from './stats';
import { JESC, PISAC, ZAMKNAC, ZAMYKAC } from './testData';

registerVerbs([PISAC, ZAMKNAC, ZAMYKAC, JESC]);
registerSentences([{ id: 's1', text: 'Kasiu, {0} okno!', ru: 'Кася, закрой окно!', lemma: 'zamknąć', cell: 'imp:2sg', clue: ['Kasiu'] }]);

let n = 0;
const att = (p: Partial<Attempt> & { cell: string; lemma?: string }): Attempt => {
  const { cell, lemma = 'pisać', ...rest } = p;
  return {
    id: `a${n++}`,
    ts: Date.now() - 1000,
    module: 'verbs',
    mode: 'conjugate',
    itemId: `verb:${lemma}:${cell}`,
    correct: true,
    expected: '',
    given: '',
    ms: 0,
    tags: [`cell:${cell}`, `lemma:${lemma}`, `number:${cell.includes('pl') ? 'pl' : 'sg'}`, ...(cell.split(':')[2] ? [`gender:${cell.split(':')[2]}`] : [])],
    ...rest,
  };
};

describe('статистика глаголов', () => {
  it('задания режимов: предложения, клетки, таблицы', () => {
    expect(modeItems([ZAMKNAC], 'sentence').map((x) => x.key)).toEqual(['context|verb-sentence:s1']);
    expect(modeItems([PISAC], 'table')).toHaveLength(3);
    expect(modeItems([PISAC], 'identify').every((x) => /^(imp|cond):/.test(x.cell))).toBe(true);
  });

  it('уровни и динамика по навыку режима', () => {
    const th = levelThresholds({ intervals: INTERVAL_DAYS });
    const attempts = [att({ cell: 'imp:2sg' }), att({ cell: 'imp:2pl', correct: false })];
    const items = modeItems([PISAC], 'conjugate');
    const levels = verbLevels(items, verbStates(attempts), th);
    expect(levels.learning).toEqual(expect.arrayContaining(['input|verb:pisać:imp:2sg', 'input|verb:pisać:imp:2pl']));
    expect(levels.new.length).toBe(items.length - 2);
    // ответы «Выбери форму» в динамику режима «Проспрягай» не попадают
    const h = verbHistory([...attempts, att({ cell: 'imp:1pl', mode: 'choose-form', correct: false })], items, th);
    expect(h[h.length - 1].counts.error).toBe(1);
  });

  it('путаница «нужна → выбрана» и трудные места', () => {
    const attempts = [
      att({ cell: 'imp:2sg', correct: false, givenCategory: 'imp:2pl', given: 'piszcie' }),
      att({ cell: 'imp:2sg', correct: false, givenCategory: 'imp:2pl', given: 'piszcie' }),
      att({ cell: 'imp:2sg' }),
      att({ cell: 'cond:1sg:f', correct: false, givenCategory: 'cond:1sg:m' }),
    ];
    expect(confusions(attempts)).toEqual([
      { expected: 'imp:2sg', given: 'imp:2pl', count: 2 },
      { expected: 'cond:1sg:f', given: 'cond:1sg:m', count: 1 },
    ]);
    const p = problemForms(attempts);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ lemma: 'pisać', cell: 'imp:2sg', errors: 2, total: 3, lastWrong: 'piszcie' });
  });

  it('число и род одной подписью', () => {
    expect(numberGender(att({ cell: 'cond:1pl:m-pers' }))).toBe('pl:m-pers');
    expect(numberGender(att({ cell: 'imp:2sg' }))).toBe('sg');
  });
});
