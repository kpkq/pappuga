import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { errorKindCounts, myVariants, problemChunks, selfAcceptedShare } from './stats';

let seq = 0;
const att = (itemId: string, correct: boolean, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts: 1000 + seq,
  module: 'chunks',
  mode: 'produce',
  itemId,
  correct,
  expected: 'płacę kartą',
  given: 'x',
  tags: [],
  ms: 1000,
  ...extra,
});

describe('problemChunks', () => {
  const data = [
    // a: 3 ответа, 2 ошибки
    att('a', false, { given: 'old' }),
    att('a', true),
    att('a', false, { given: 'newest' }),
    // b: 4 ответа, 2 ошибки — та же сумма ошибок, но точность лучше
    att('b', false),
    att('b', false),
    att('b', true),
    att('b', true),
    // c: мало ответов
    att('c', false),
    att('c', false),
    // d: без ошибок
    att('d', true),
    att('d', true),
    att('d', true),
    // чужой модуль
    att('a', false, { module: 'cases' }),
  ];
  it('sorts by errors, then worse accuracy; needs min attempts and an error', () => {
    expect(problemChunks(data).map((p) => p.chunkId)).toEqual(['a', 'b']);
  });
  it('remembers the latest wrong answer', () => {
    expect(problemChunks(data)[0]).toMatchObject({ total: 3, errors: 2, lastWrong: 'newest' });
  });
  it('skips chunks marked as known', () => {
    expect(problemChunks(data, { known: new Set(['a']) }).map((p) => p.chunkId)).toEqual(['b']);
  });
});

describe('errorKindCounts', () => {
  it('counts error-kind tags, most frequent first', () => {
    const data = [
      att('a', false, { tags: ['error-kind:ending'] }),
      att('b', false, { tags: ['error-kind:typo'] }),
      att('c', true, { tags: ['error-kind:typo', 'self-accepted'] }),
    ];
    expect(errorKindCounts(data)).toEqual([
      { kind: 'typo', count: 2 },
      { kind: 'ending', count: 1 },
    ]);
  });
});

describe('myVariants', () => {
  it('lists self-accepted answers, merging the same answer typed differently', () => {
    const data = [
      att('a', true, { given: 'Płace kartą', tags: ['self-accepted'], ts: 1 }),
      att('a', true, { given: 'płace kartą!', tags: ['self-accepted'], ts: 5 }),
      att('b', true, { given: 'other', tags: ['self-accepted'], ts: 3 }),
      att('c', false, { given: 'not accepted' }),
    ];
    const v = myVariants(data);
    expect(v.map((x) => [x.chunkId, x.count])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
    expect(v[0].given).toBe('płace kartą!');
  });
  it('share of self-accepted answers', () => {
    expect(selfAcceptedShare([att('a', true, { tags: ['self-accepted'] }), att('b', true)])).toEqual({ count: 1, share: 0.5 });
  });
});
