// Загрузка реальных данных в тестах (без import.meta.glob, который есть только в Vite-сборке).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ContentBank } from './exercises';
import type { Adjective, Lexeme, Pronoun, Sentence } from './types';

const dataDir = join(import.meta.dirname, 'data');
const read = <T>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T;

export function sentencesForTest(): Sentence[] {
  const dir = join(dataDir, 'sentences');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => read<Sentence[]>(join(dir, f)));
}

export function bankForTest(): ContentBank {
  return {
    sentences: sentencesForTest(),
    lexemes: read<Lexeme[]>(join(dataDir, 'lexemes.json')),
    pronouns: read<Pronoun[]>(join(dataDir, 'pronouns.json')),
    adjectives: read<Adjective[]>(join(dataDir, 'adjectives.json')),
  };
}
