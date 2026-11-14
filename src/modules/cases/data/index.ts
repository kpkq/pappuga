import type { Rule, Sentence } from '../types';
import rulesJson from './rules.json';

export const rules = rulesJson as Rule[];
export const rulesById = new Map(rules.map((r) => [r.id, r]));

const sentenceFiles = import.meta.glob<Sentence[]>('./sentences/*.json', {
  eager: true,
  import: 'default',
});

export const sentences: Sentence[] = Object.values(sentenceFiles).flat();
