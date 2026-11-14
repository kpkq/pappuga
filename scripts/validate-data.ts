// Проверка контента модуля «Падежи»: npm run validate
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rule, Sentence } from '../src/modules/cases/types';
import { coverageReport, validateRules, validateSentences } from '../src/modules/cases/validate';

const dataDir = join(import.meta.dirname, '..', 'src', 'modules', 'cases', 'data');
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

const rules = readJson<Rule[]>(join(dataDir, 'rules.json'));
const sentDir = join(dataDir, 'sentences');
const sentences = readdirSync(sentDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson<Sentence[]>(join(sentDir, f)));

const r1 = validateRules(rules);
const r2 = validateSentences(sentences, rules);
const errors = [...r1.errors, ...r2.errors];
const warnings = [...r1.warnings, ...r2.warnings];

console.log(`Правил: ${rules.length}`);
console.log(coverageReport(sentences));
if (warnings.length) console.log(`\nПредупреждений: ${warnings.length} (непроверенные предложения)`);

if (errors.length) {
  console.error(`\n❌ Ошибок: ${errors.length}`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✅ Данные корректны');
