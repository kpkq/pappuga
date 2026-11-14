import type { Lexeme, Pronoun, Rule, Sentence } from '../types';
import lexemesJson from './lexemes.json';
import pronounsJson from './pronouns.json';
import rulesJson from './rules.json';

export const rules = rulesJson as Rule[];
export const lexemes = lexemesJson as Lexeme[];
export const pronouns = pronounsJson as Pronoun[];
export const rulesById = new Map(rules.map((r) => [r.id, r]));

const sentenceFiles = import.meta.glob<Sentence[]>('./sentences/*.json', {
  eager: true,
  import: 'default',
});

export const sentences: Sentence[] = Object.values(sentenceFiles).flat();

export const bank = { sentences, lexemes, pronouns };
