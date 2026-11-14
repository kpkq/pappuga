import { describe, expect, it } from 'vitest';
import { diffChars, levenshtein } from './diff';

describe('levenshtein', () => {
  it('counts edits', () => {
    expect(levenshtein('kota', 'kota')).toBe(0);
    expect(levenshtein('kota', 'kot')).toBe(1);
    expect(levenshtein('rachnuek', 'rachunek')).toBe(2);
    expect(levenshtein('', 'abc')).toBe(3);
  });
});

describe('diffChars', () => {
  it('marks extra and missing characters', () => {
    expect(diffChars('kartę', 'kartą')).toEqual([
      { op: 'same', text: 'kart' },
      { op: 'del', text: 'ę' },
      { op: 'ins', text: 'ą' },
    ]);
    expect(diffChars('płacę z kartą', 'płacę kartą')).toEqual([
      { op: 'same', text: 'płacę ' },
      { op: 'del', text: 'z ' },
      { op: 'same', text: 'kartą' },
    ]);
  });
  it('rebuilds both strings', () => {
    const parts = diffChars('poprosze kawe', 'poproszę kawę');
    expect(parts.filter((p) => p.op !== 'ins').map((p) => p.text).join('')).toBe('poprosze kawe');
    expect(parts.filter((p) => p.op !== 'del').map((p) => p.text).join('')).toBe('poproszę kawę');
  });
});
