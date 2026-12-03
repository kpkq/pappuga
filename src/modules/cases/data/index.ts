import type { Adjective, Guide, Lexeme, Pronoun, Reference, Rule, Sentence } from '../types';
import adjectivesJson from './adjectives.json';
import guideJson from './guide.json';
import lexemesJson from './lexemes.json';
import pronounsJson from './pronouns.json';
import referenceJson from './reference.json';
import rulesJson from './rules.json';

export const reference = referenceJson as Reference;
export const guide = guideJson as Guide;

export const rules = rulesJson as Rule[];
export const lexemes = lexemesJson as Lexeme[];
export const pronouns = pronounsJson as Pronoun[];
export const adjectives = adjectivesJson as Adjective[];
export const rulesById = new Map(rules.map((r) => [r.id, r]));

const sentenceFiles = import.meta.glob<Sentence[]>('./sentences/*.json', {
  eager: true,
  import: 'default',
});

export const sentences: Sentence[] = Object.values(sentenceFiles).flat();

export const bank = { sentences, lexemes, pronouns, adjectives };
