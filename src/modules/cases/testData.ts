// Загрузка реальных данных в тестах (без import.meta.glob, который есть только в Vite-сборке).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sentence } from './types';

export function sentencesForTest(): Sentence[] {
  const dir = join(import.meta.dirname, 'data', 'sentences');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Sentence[]);
}
