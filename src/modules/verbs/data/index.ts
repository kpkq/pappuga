import { registerSentences, registerVerbs } from '../exercises';
import type { Verb, VerbSentence } from '../types';
import sentencesJson from './sentences.json';
import verbsJson from './verbs.json';

/** Сначала частотные по rank, затем ручной список по алфавиту. */
export const verbs: Verb[] = [...(verbsJson as Verb[])].sort(
  (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.lemma.localeCompare(b.lemma, 'pl'),
);
export const verbsByLemma = new Map(verbs.map((v) => [v.lemma, v]));
registerVerbs(verbs);

export const verbSentences = sentencesJson as VerbSentence[];
registerSentences(verbSentences);
