// Проверка контента модулей «Падежи», «Чанки», «Диалоги» и «Глаголы»: npm run validate
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Adjective, Guide, Lexeme, Pronoun, Reference, Rule, Sentence } from '../src/modules/cases/types';
import {
  coverageReport,
  diversityWarnings,
  validateAdjectives,
  validateGuide,
  validateLexemes,
  validatePronouns,
  validateReference,
  validateRules,
  validateSentences,
} from '../src/modules/cases/validate';
import type { Chunk, Topic, TopicGroup } from '../src/modules/chunks/types';
import { chunksReport, validateChunks, validateTopics } from '../src/modules/chunks/validate';
import { mainThemes } from '../src/modules/dialogs/themes';
import type { Dialog } from '../src/modules/dialogs/types';
import { chunksWithoutDialog, dialogsReport, validateDialogs } from '../src/modules/dialogs/validate';
import type { CopulaSentence, Verb, VerbSentence } from '../src/modules/verbs/types';
import { copulaReport, sentencesReport, validateCopula, validateVerbs, validateVerbSentences, verbsReport } from '../src/modules/verbs/validate';

const dataDir = join(import.meta.dirname, '..', 'src', 'modules', 'cases', 'data');
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

const rules = readJson<Rule[]>(join(dataDir, 'rules.json'));
const lexemes = readJson<Lexeme[]>(join(dataDir, 'lexemes.json'));
const adjectives = readJson<Adjective[]>(join(dataDir, 'adjectives.json'));
const pronouns = readJson<Pronoun[]>(join(dataDir, 'pronouns.json'));
const reference = readJson<Reference>(join(dataDir, 'reference.json'));
const guide = readJson<Guide>(join(dataDir, 'guide.json'));
const sentDir = join(dataDir, 'sentences');
const sentences = readdirSync(sentDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson<Sentence[]>(join(sentDir, f)));

const chunksDir = join(import.meta.dirname, '..', 'src', 'modules', 'chunks', 'data');
const topics = readJson<Topic[]>(join(chunksDir, 'topics.json'));
const topicGroups = readJson<TopicGroup[]>(join(chunksDir, 'groups.json'));
const chunkFilesDir = join(chunksDir, 'chunks');
const chunks = readdirSync(chunkFilesDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson<Chunk[]>(join(chunkFilesDir, f)));

const dialogsDir = join(import.meta.dirname, '..', 'src', 'modules', 'dialogs', 'data', 'dialogs');
const dialogs = readdirSync(dialogsDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readJson<Dialog[]>(join(dialogsDir, f)));
const verbs = readJson<Verb[]>(join(import.meta.dirname, '..', 'src', 'modules', 'verbs', 'data', 'verbs.json'));
const verbSentences = readJson<VerbSentence[]>(join(import.meta.dirname, '..', 'src', 'modules', 'verbs', 'data', 'sentences.json'));
const verbSentenceCheck = validateVerbSentences(verbSentences, verbs);
const copula = readJson<CopulaSentence[]>(join(import.meta.dirname, '..', 'src', 'modules', 'verbs', 'data', 'copula.json'));
const copulaCheck = validateCopula(copula);
const themes = mainThemes([...topics].sort((a, b) => a.order - b.order), topicGroups);

const results = [
  validateRules(rules),
  validateSentences(sentences, rules, adjectives),
  validateLexemes(lexemes),
  validateAdjectives(adjectives),
  validatePronouns(pronouns),
  validateReference(reference),
  validateGuide(guide, rules),
  validateTopics(topics, topicGroups),
  validateChunks(chunks, topics, new Set(rules.map((r) => r.id))),
  validateDialogs(dialogs, themes, new Set(rules.map((r) => r.id)), new Set(chunks.map((c) => c.id))),
  validateVerbs(verbs),
  { errors: verbSentenceCheck.errors, warnings: [] },
  { errors: copulaCheck.errors, warnings: [] },
];
const errors = results.flatMap((r) => r.errors);
const warnings = results.flatMap((r) => r.warnings);

console.log(`Правил: ${rules.length}`);
console.log(coverageReport(sentences));
const diversity = diversityWarnings(sentences);
if (diversity.length) {
  console.log(`  ⚠ разнообразие (SPEC §9): ${diversity.length}`);
  for (const w of diversity) console.log(`    - ${w}`);
}
console.log(
  `Лексем для склонения: ${lexemes.length} (исключений: ${lexemes.filter((l) => l.exception).length}), местоимений: ${pronouns.length}, прилагательных: ${adjectives.length} (в топе: ${adjectives.filter((a) => a.rank).length})`,
);
console.log(chunksReport(chunks, topics));
console.log(dialogsReport(dialogs, themes));
const orphans = chunksWithoutDialog(dialogs, chunks.map((c) => c.id));
console.log(`  чанков в диалогах: ${chunks.length - orphans.length} из ${chunks.length}`);
if (orphans.length) {
  const byId = new Map(chunks.map((c) => [c.id, c]));
  console.log(`  ⚠ чанков без диалога: ${orphans.length}`);
  for (const id of orphans) console.log(`    - ${id}: ${byId.get(id)!.pl}`);
}
console.log(verbsReport(verbs));
console.log(sentencesReport(verbSentences));
for (const w of verbSentenceCheck.warnings) console.log(`  ⚠ ${w}`);
console.log(copulaReport(copula));
for (const w of copulaCheck.warnings) console.log(`  ⚠ ${w}`);
if (warnings.length) console.log(`\nПредупреждений: ${warnings.length} (разнообразие предложений)`);

if (errors.length) {
  console.error(`\n❌ Ошибок: ${errors.length}`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✅ Данные корректны');
