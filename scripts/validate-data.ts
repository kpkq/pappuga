// Проверка контента модуля «Падежи»: npm run validate
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Lexeme, Pronoun, Reference, Rule, Sentence } from '../src/modules/cases/types';
import {
  coverageReport,
  validateLexemes,
  validatePronouns,
  validateReference,
  validateRules,
  validateSentences,
} from '../src/modules/cases/validate';

const dataDir = join(import.meta.dirname, '..', 'src', 'modules', 'cases', 'data');
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

const rules = readJson<Rule[]>(join(dataDir, 'rules.json'));
const lexemes = readJson<Lexeme[]>(join(dataDir, 'lexemes.json'));
const pronouns = readJson<Pronoun[]>(join(dataDir, 'pronouns.json'));
const reference = readJson<Reference>(join(dataDir, 'reference.json'));
const sentDir = join(dataDir, 'sentences');
const sentences = readdirSync(sentDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson<Sentence[]>(join(sentDir, f)));

const results = [
  validateRules(rules),
  validateSentences(sentences, rules),
  validateLexemes(lexemes),
  validatePronouns(pronouns),
  validateReference(reference),
];
const errors = results.flatMap((r) => r.errors);
const warnings = results.flatMap((r) => r.warnings);

console.log(`Правил: ${rules.length}`);
console.log(coverageReport(sentences));
console.log(
  `Лексем для склонения: ${lexemes.length} (исключений: ${lexemes.filter((l) => l.exception).length}), местоимений: ${pronouns.length}`,
);
if (warnings.length) console.log(`\nПредупреждений: ${warnings.length} (непроверенные предложения)`);

if (errors.length) {
  console.error(`\n❌ Ошибок: ${errors.length}`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✅ Данные корректны');
