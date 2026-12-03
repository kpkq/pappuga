import { afterEach, describe, expect, it } from 'vitest';
import { __setLangForTest, localized, t, tp } from './i18n';

const ANSWERS = { ru: ['ответ', 'ответа', 'ответов'], pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'] } as const;
const DIALOGS = { ru: ['диалог', 'диалога', 'диалогов'], pl: ['dialog', 'dialogi', 'dialogów'] } as const;
const plural = (n: number, m: { ru: readonly string[]; pl: readonly string[] }) =>
  tp(n, m as unknown as Parameters<typeof tp>[1]);

describe('i18n', () => {
  afterEach(() => __setLangForTest('ru'));

  it('t отдаёт строку текущего языка', () => {
    expect(t({ ru: 'Тренировка', pl: 'Trening' })).toBe('Тренировка');
    __setLangForTest('pl');
    expect(t({ ru: 'Тренировка', pl: 'Trening' })).toBe('Trening');
  });

  it('tp: русские формы по числу', () => {
    expect([1, 2, 5, 11, 21, 22, 25].map((n) => plural(n, ANSWERS))).toEqual([
      'ответ', 'ответа', 'ответов', 'ответов', 'ответ', 'ответа', 'ответов',
    ]);
  });

  it('tp: польские формы по числу (21 — many, 22 — few)', () => {
    __setLangForTest('pl');
    expect([0, 1, 2, 5, 12, 21, 22, 25].map((n) => plural(n, DIALOGS))).toEqual([
      'dialogów', 'dialog', 'dialogi', 'dialogów', 'dialogów', 'dialogów', 'dialogi', 'dialogów',
    ]);
  });

  it('localized: значение меняется вместе с языком', () => {
    const L = localized({ sg: { ru: 'ед. ч.', pl: 'l. poj.' } });
    expect(L.sg).toBe('ед. ч.');
    __setLangForTest('pl');
    expect(L.sg).toBe('l. poj.');
  });
});
