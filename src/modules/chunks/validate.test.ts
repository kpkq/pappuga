import { describe, expect, it } from 'vitest';
import rulesJson from '../cases/data/rules.json';
import type { Rule } from '../cases/types';
import { chunks, groups, topics } from './data';
import type { Chunk } from './types';
import { validateChunks, validateTopics } from './validate';

const ruleIds = new Set((rulesJson as Rule[]).map((r) => r.id));

const good = (): Chunk => ({
  id: 't-1',
  topic: 'work',
  pl: 'płacę kartą',
  ru: 'плачу картой',
  type: 'collocation',
  level: 'A1',
  examples: [
    { text: '{0}, dobrze?', answer: 'Płacę kartą', ru: 'Плачу картой, хорошо?' },
    { text: 'Zawsze {0}.', answer: 'płacę kartą', ru: 'Я всегда плачу картой.' },
  ],
  distractors: [
    { text: 'płacę kartę', kind: 'case' },
    { text: 'płacę na kartę', kind: 'prep' },
    { text: 'płacę z kartą', kind: 'prep' },
  ],
  rules: ['tool_instr'],
  verified: true,
});

const errorsOf = (c: Chunk) => validateChunks([c], topics, ruleIds).errors;

describe('validateChunks', () => {
  it('accepts the bundled data', () => {
    expect(validateTopics(topics, groups).errors).toEqual([]);
    expect(validateChunks(chunks, topics, ruleIds).errors).toEqual([]);
  });
  it('accepts a good chunk', () => expect(errorsOf(good())).toEqual([]));
  it('checks variants: own translation, no repeats', () => {
    expect(errorsOf({ ...good(), variants: [{ pl: 'płacę gotówką', ru: 'плачу наличными' }] })).toEqual([]);
    expect(errorsOf({ ...good(), variants: [{ pl: 'płacę gotówką', ru: 'плачу картой' }] }).join()).toMatch(/совпадает с основным/);
    expect(errorsOf({ ...good(), variants: [{ pl: 'Płacę kartą', ru: 'другое' }] }).join()).toMatch(/повтор/);
    expect(errorsOf({ ...good(), variants: [] }).join()).toMatch(/непустой/);
  });
  it('rejects unknown topic and rule', () => {
    expect(errorsOf({ ...good(), topic: 'nope' }).join()).toMatch(/неизвестная тема/);
    expect(errorsOf({ ...good(), rules: ['nope'] }).join()).toMatch(/неизвестное правило/);
  });
  it('needs exactly one {0} in every example', () => {
    const c = good();
    c.examples[0] = { ...c.examples[0], text: 'Bez miejsca.' };
    expect(errorsOf(c).join()).toMatch(/ровно один \{0\}/);
  });
  it('rejects a distractor equal to a correct answer (ignoring punctuation and case)', () => {
    const c = good();
    c.accept = ['płacę kartą kredytową'];
    c.distractors[0] = { text: 'Płacę kartą kredytową!', kind: 'case' };
    expect(errorsOf(c).join()).toMatch(/совпадает с верным/);
  });
  it('needs exactly 3 unique distractors', () => {
    expect(errorsOf({ ...good(), distractors: good().distractors.slice(0, 2) }).join()).toMatch(/ровно 3/);
    const c = good();
    c.distractors[1] = { ...c.distractors[0] };
    expect(errorsOf(c).join()).toMatch(/повтор/);
  });
  it('warns about unverified chunks', () => {
    expect(validateChunks([{ ...good(), verified: false }], topics, ruleIds).warnings).toHaveLength(1);
  });
});
