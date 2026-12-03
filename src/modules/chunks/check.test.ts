import { describe, expect, it } from 'vitest';
import { checkTyped, classifyError, normalize } from './check';

describe('normalize', () => {
  it('ignores case, spaces and punctuation, keeps diacritics', () => {
    expect(normalize('  Chodzi o to,  że… ')).toBe('chodzi o to że');
    expect(normalize('Smacznego!')).toBe('smacznego');
    expect(normalize('Poproszę')).toBe('poproszę');
  });
});

describe('classifyError', () => {
  const c = (g: string, e: string) => classifyError(normalize(g), normalize(e));
  it('diacritic', () => expect(c('poprosze rachunek', 'poproszę rachunek')).toBe('diacritic'));
  it('ending', () => {
    expect(c('poproszę rachunku', 'poproszę rachunek')).toBe('ending');
    expect(c('szukam prezent', 'szukam prezentu')).toBe('ending');
  });
  it('typo', () => expect(c('poproszę rachnuek', 'poproszę rachunek')).toBe('typo'));
  it('order', () => expect(c('to ile kosztuje', 'ile to kosztuje')).toBe('order'));
  it('missing / extra word', () => {
    expect(c('czym zajmujesz', 'czym się zajmujesz')).toBe('missing-word');
    expect(c('płacę z kartą', 'płacę kartą')).toBe('extra-word');
  });
  it('other', () => expect(c('dziękuję bardzo', 'poproszę rachunek')).toBe('other'));
});

describe('checkTyped', () => {
  it('accepts any listed variant regardless of punctuation', () => {
    const r = checkTyped(['poproszę rachunek', 'proszę o rachunek'], 'Proszę o rachunek.');
    expect(r).toMatchObject({ correct: true, expected: 'proszę o rachunek' });
  });
  it('picks the closest variant as expected', () => {
    const r = checkTyped(['wyślę maila', 'wyślę mail'], 'wyśle mail');
    expect(r).toMatchObject({ correct: false, expected: 'wyślę mail', errorKind: 'diacritic', diacriticOnly: true });
  });
  it('reports the error kind', () => {
    expect(checkTyped(['płacę kartą'], 'płacę kartę').errorKind).toBe('ending');
  });
});

describe('опечатки', () => {
  it('буква в основе слова — опечатка, в окончании — нет', () => {
    expect(checkTyped(['płacę kartą'], 'płace kartą').typo).toBe(false);
    expect(checkTyped(['płacę kartą'], 'pałcę kartą').typo).toBe(true);
    expect(checkTyped(['dziękuję bardzo'], 'dziękuje bardzo').typo).toBe(false);
  });
  it('совпадение с дистрактором — не опечатка', () => {
    expect(checkTyped(['płacę kartą'], 'pałcę kartą', ['pałcę kartą']).typo).toBe(false);
  });
  it('эталон — тот вариант, к которому опечатка', () => {
    const r = checkTyped(['wyślę maila', 'wyślę mejla'], 'wyślę mjela');
    expect(r.typo).toBe(true);
    expect(r.expected).toBe('wyślę mejla');
  });
});
