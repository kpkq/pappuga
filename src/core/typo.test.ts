import { describe, expect, it } from 'vitest';
import { acceptTypo, canAcceptTypo, commonPrefixLength, isTypo, isTypoAccepted, singleEdit, undoTypo } from './typo';
import type { Attempt } from './types';

describe('singleEdit', () => {
  it('позиция единственной правки', () => {
    expect(singleEdit('ksiażkę', 'książkę')).toBe(3); // замена
    expect(singleEdit('ksążkę', 'książkę')).toBe(2); // пропущена буква
    expect(singleEdit('ksiąażkę', 'książkę')).toBe(4); // лишняя буква
    expect(singleEdit('kisążkę', 'książkę')).toBe(2); // перестановка: правая буква
    expect(singleEdit('ksiazke', 'książkę')).toBeNull(); // две правки
    expect(singleEdit('kot', 'kot')).toBeNull();
  });
});

describe('isTypo', () => {
  it('одна буква в основе — опечатка, в окончании — нет', () => {
    expect(isTypo('ksiażkę', 'książkę')).toBe(true);
    expect(isTypo('książke', 'książkę')).toBe(false); // «хвостик» в окончании — ошибка формы
    expect(isTypo('kotom', 'kotem')).toBe(false);
    expect(isTypo('dziękuje', 'dziękuję')).toBe(false);
    expect(isTypo('ksiazke', 'książkę')).toBe(false); // две правки
  });
  it('регистр и пробелы не важны; пустой и совпадающий ввод — не опечатка', () => {
    expect(isTypo('  Ksiażkę ', 'książkę')).toBe(true);
    expect(isTypo('', 'książkę')).toBe(false);
    expect(isTypo('książkę', 'Książkę')).toBe(false);
  });
  it('фраза: слова те же, по одной правке на слово, всего — одна на 20 букв', () => {
    expect(isTypo('pszepraszam bardzo', 'przepraszam bardzo')).toBe(true);
    expect(isTypo('pszepraszam badzo', 'przepraszam bardzo')).toBe(false); // 2 правки на 16 букв
    const long = 'przepraszam ale nie rozumiem tego pytania w ogóle dzisiaj'; // 49 букв → до 2 правок
    expect(isTypo('pszepraszam ale nie rozumiem tego ptyania w ogóle dzisiaj', long)).toBe(true);
    expect(isTypo('pszepraszam ale nie rozumiem tgo ptyania w ogóle dzisiaj', long)).toBe(false);
    expect(isTypo('przepraszam bardzo', 'przepraszam')).toBe(false); // разное число слов
  });
  it('другая настоящая форма — не опечатка', () => {
    expect(isTypo('ksiażkę', 'książkę', { otherForms: ['ksiażkę'] })).toBe(false);
  });
  it('protectFrom задаёт начало окончания', () => {
    expect(isTypo('ksiązkę', 'książkę', { protectFrom: () => 4 })).toBe(false);
    expect(isTypo('ksiązkę', 'książkę', { protectFrom: () => 5 })).toBe(true);
  });
});

describe('commonPrefixLength', () => {
  it('общее начало форм', () => {
    expect(commonPrefixLength(['kot', 'kota', 'kocie'])).toBe(2);
    expect(commonPrefixLength([])).toBe(0);
  });
});

const att = (over: Partial<Attempt>): Attempt => ({
  id: 'a', ts: 0, module: 'cases', mode: 'type-form', itemId: 'x', correct: false, expected: 'e', given: 'g', tags: [], ms: 0,
  ...over,
});

describe('acceptTypo / undoTypo', () => {
  it('засчитывает попытку с опечаткой и отменяет', () => {
    const a = att({ typo: true });
    expect(canAcceptTypo(a)).toBe(true);
    const ok = acceptTypo(a);
    expect(ok.correct).toBe(true);
    expect(isTypoAccepted(ok)).toBe(true);
    expect(canAcceptTypo(ok)).toBe(false);
    const back = undoTypo(ok);
    expect(back.correct).toBe(false);
    expect(back.tags).toEqual([]);
  });
  it('без опечатки ничего не меняет', () => {
    const a = att({});
    expect(canAcceptTypo(a)).toBe(false);
    expect(acceptTypo(a)).toEqual(a);
  });
  it('составной ответ: засчитываются только слова с опечаткой', () => {
    const a = att({ correct: false, typo: false, parts: [att({ id: 'p', typo: true })] });
    expect(canAcceptTypo(a)).toBe(true);
    const ok = acceptTypo(a);
    expect(ok.correct).toBe(false);
    expect(ok.parts![0].correct).toBe(true);
    expect(isTypoAccepted(ok)).toBe(true);
    expect(undoTypo(ok).parts![0].correct).toBe(false);
  });
});
