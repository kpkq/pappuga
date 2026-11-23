/**
 * Частотные существительные с формами склонения из Викисловаря (pl.wiktionary.org).
 *
 *   npx tsx scripts/wiktionary-lexemes.ts [--top 300] [--out <dir>]
 *
 * 1. Берёт частотный список «Otwarty słownik frekwencyjny leksemów» (J. Kazojć, GPL),
 *    опубликованный в Викисловаре.
 * 2. По порядку частоты запрашивает статьи (по 50 за запрос) и оставляет те, где первая
 *    часть речи в польском разделе — rzeczownik (минус EXCLUDE — слова, которые в тексте
 *    почти всегда другая часть речи).
 * 3. Из шаблона {{odmiana-rzeczownik-polski}} берёт формы (варианты с пометками
 *    «устар.», «редк.», «регион.», «разг.» отбрасываются), из заголовка — род,
 *    из {{tłumaczenia}} — русский перевод нужного значения.
 * 4. Пишет candidates.json и report.md (сверка с lexemes.json) в --out.
 *
 * Статьи кэшируются в node_modules/.cache/wiktionary — повторный запуск сеть не трогает.
 * Тексты Викисловаря — CC BY-SA 4.0.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CASES, type Case, type Gender, type GNumber, type Lexeme } from '../src/modules/cases/types';
import {
  CASE_NAMES, arg, block, cleanValue, covers, fetchPages, frequencyList, polishSection, russian,
} from './wiktionary-common';
import type { Cell } from './wiktionary-common';

/** В частотном списке это почти всегда не существительное (предлог, наречие, прилагательное…). */
const EXCLUDE = new Set([
  'miał', 'bez', 'niż', 'swoje', 'zbyt', 'poza', 'jutro', 'lada', 'rad', 'pat', 'bob', 'głąb', 'obcy',
  'cześć', 'hrabia', 'zdecydowanie', 'cholera', 'koło', 'szkoda', 'stanie', 'ucha', 'gorąco', 'zimno', 'lewo', 'mary',
]);
/** Какое значение брать, если первое не то (номер значения в статье, как «(1.5)»). */
const PREFER_SENSE: Record<string, string> = { pokój: '1.5' };
const TOP = Number(arg('--top', '300'));
const OUT = arg('--out', 'scripts/out');

const GENDERS: [RegExp, Gender][] = [
  [/męskoosobow/, 'm-pers'],
  [/męskozwierzęc/, 'm-anim'],
  [/męskorzeczow/, 'm-inan'],
  [/żeńsk/, 'f'],
  [/nijak/, 'n'],
];

/** Шаблоны {{odmiana-rzeczownik-polski ...}} с метками значений «(1.1-4)». */
function declensionTemplates(text: string): { label: string; tpl: string }[] {
  const out: { label: string; tpl: string }[] = [];
  let from = 0;
  for (;;) {
    const start = text.indexOf('{{odmiana-rzeczownik-polski', from);
    if (start < 0) return out;
    // метка значений в начале строки: «: (1.1-3) <ref>…</ref>{{odmiana-…»
    const lineStart = text.lastIndexOf('\n', start) + 1;
    const label = /^:\s*\(([\d.,\s-]+)\)/.exec(text.slice(lineStart, start))?.[1] ?? '';
    let depth = 0, end = -1;
    for (let i = start; i < text.length - 1; i++) {
      if (text[i] === '{' && text[i + 1] === '{') { depth++; i++; }
      else if (text[i] === '}' && text[i + 1] === '}') { depth--; i++; if (depth === 0) { end = i + 1; break; } }
    }
    if (end < 0) return out;
    out.push({ label, tpl: text.slice(start, end) });
    from = end;
  }
}

function parseTemplate(tpl: string) {
  const cells: Partial<Record<GNumber, Partial<Record<Case, Cell>>>> = {};
  for (const line of tpl.replace(/\}\}\s*$/, '').split(/\n\s*\|/).slice(1)) {
    const m = /^([^=]+?)\s*=\s*([\s\S]*?)\s*$/.exec(line);
    if (!m) continue;
    const km = /^(\S+)\s+(lp|lm)$/.exec(m[1].trim());
    if (km && CASE_NAMES[km[1]]) {
      const n: GNumber = km[2] === 'lp' ? 'sg' : 'pl';
      (cells[n] ??= {})[CASE_NAMES[km[1]]] = cleanValue(m[2]);
    }
  }
  return cells;
}

export interface Candidate {
  rank: number;
  freqRank: number;
  lemma: string;
  gender: Gender | null;
  genderLine: string;
  translation: string | null;
  forms: Lexeme['forms'] | null;
  singularOnly: boolean;
  suspicious: string[];
  skip?: string;
}

function analyse(title: string, wikitext: string): Omit<Candidate, 'rank' | 'freqRank'> | null {
  const sec = polishSection(wikitext, title);
  if (!sec) return null;
  const sense = PREFER_SENSE[title] ?? '1.1';
  const meanings = block(sec, 'znaczenia');
  // строка части речи перед нужным значением
  const lines = meanings.split('\n');
  const idx = lines.findIndex((l) => l.replace(/\s/g, '').startsWith(`:(${sense})`));
  const posLine = [...lines.slice(0, idx >= 0 ? idx : lines.length)].reverse().find((l) => /^''[^']/.test(l));
  const firstPos = lines.find((l) => /^''[^']/.test(l));
  if (!posLine || !firstPos || !/^''rzeczownik/.test(firstPos.trim())) return null;
  const genderLine = posLine.replace(/'/g, '').trim();
  const g = GENDERS.find(([re]) => re.test(genderLine));
  const base = {
    lemma: title, gender: g ? g[1] : null, genderLine, translation: russian(sec, sense),
    suspicious: [] as string[], singularOnly: false,
  };
  const tpls = declensionTemplates(block(sec, 'odmiana'));
  const chosen = tpls.find((t) => covers(t.label, sense)) ?? tpls[0];
  if (!chosen) return { ...base, forms: null, skip: 'нет таблицы odmiana-rzeczownik-polski' };
  const cells = parseTemplate(chosen.tpl);
  const forms: Lexeme['forms'] = { sg: {} as Record<Case, string | string[]> };
  const missing: Record<GNumber, string[]> = { sg: [], pl: [] };
  const pl = {} as Record<Case, string | string[]>;
  for (const n of ['sg', 'pl'] as GNumber[])
    for (const c of CASES) {
      const cell = cells[n]?.[c];
      if (!cell || cell.forms.length === 0) { missing[n].push(c); continue; }
      (n === 'sg' ? forms.sg : pl)[c] = cell.forms.length === 1 ? cell.forms[0] : cell.forms;
      if (cell.suspicious) base.suspicious.push(`${n}/${c}: ${cell.raw}`);
    }
  if (missing.sg.length) return { ...base, forms: null, skip: `нет форм ед. ч.: ${missing.sg.join(', ')}` };
  if (missing.pl.length === 0) forms.pl = pl;
  else if (missing.pl.length === CASES.length) base.singularOnly = true;
  else return { ...base, forms: null, skip: `неполное мн. ч.: нет ${missing.pl.join(', ')}` };
  if (!g || /lub|\//.test(genderLine)) base.suspicious.push(`род: ${genderLine}`);
  return { ...base, forms };
}

const fmtForms = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(' / ') : v ?? '—');

/** --words kawa,herbata — только эти слова (вне частотного списка) → <out>/words.json для ручного переноса в lexemes.json. */
async function onlyWords(list: string[]) {
  const pages = await fetchPages(list);
  const out: Omit<Candidate, 'rank' | 'freqRank'>[] = [];
  for (const w of list) {
    const a = analyse(w, pages.get(w) ?? '');
    if (!a) { console.log(`- ${w}: не существительное или нет статьи`); continue; }
    if (a.skip) console.log(`- ${w}: ${a.skip}`);
    else console.log(`+ ${w} — ${a.gender ?? '?'} — ${a.translation ?? '?'}${a.singularOnly ? ' — только ед. ч.' : ''}${a.suspicious.length ? ` — проверить: ${a.suspicious.join(' | ')}` : ''}`);
    out.push(a);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'words.json'), JSON.stringify(out, null, 1));
  console.log(`готово: ${join(OUT, 'words.json')}`);
}

async function main() {
  const only = arg('--words', '');
  if (only) return onlyWords(only.split(',').map((w) => w.trim()).filter(Boolean));
  const freq = await frequencyList();
  if (freq.length < 1000) throw new Error('частотный список не распознан');
  const existing: Lexeme[] = JSON.parse(readFileSync('src/modules/cases/data/lexemes.json', 'utf8'));

  const candidates: Candidate[] = [];
  const skipped: Candidate[] = [];
  const words = freq.map((w, i) => ({ w, i })).filter(({ w }) => /^[a-ząćęłńóśźż]+$/.test(w) && !EXCLUDE.has(w));
  for (let i = 0; i < words.length && candidates.length < TOP; i += 50) {
    const batch = words.slice(i, i + 50);
    const pages = await fetchPages(batch.map((b) => b.w));
    for (const { w, i: fi } of batch) {
      if (candidates.length >= TOP) break;
      const a = analyse(w, pages.get(w) ?? '');
      if (!a) continue;
      const c = { rank: 0, freqRank: fi + 1, ...a };
      if (a.skip) skipped.push(c);
      else candidates.push({ ...c, rank: candidates.length + 1 });
    }
    process.stdout.write(`\rпроверено ${Math.min(i + 50, words.length)} слов, существительных ${candidates.length}`);
  }
  process.stdout.write('\n');

  // существующие лексемы вне топа тоже сверяем
  const inTop = new Set(candidates.map((c) => c.lemma));
  const extraTitles = existing.map((l) => l.lemma).filter((l) => !inTop.has(l));
  const extraPages = await fetchPages(extraTitles);
  const reference = new Map<string, Omit<Candidate, 'rank' | 'freqRank'>>(candidates.map((c) => [c.lemma, c]));
  for (const t of extraTitles) {
    const a = analyse(t, extraPages.get(t) ?? '');
    if (a) reference.set(t, a);
  }

  mkdirSync(OUT, { recursive: true });
  const refObj = Object.fromEntries([...reference].map(([k, v]) => [k, v]));
  writeFileSync(join(OUT, 'candidates.json'), JSON.stringify({ candidates, skipped, reference: refObj }, null, 1));

  const r: string[] = ['# Лексемы из Викисловаря', '', `Существительных: ${candidates.length} (только ед. ч.: ${candidates.filter((c) => c.singularOnly).length}), пропущено: ${skipped.length}`, ''];
  r.push('## Расхождения с текущим lexemes.json', '');
  for (const lx of existing) {
    const ref = reference.get(lx.lemma);
    if (!ref?.forms) { r.push(`- **${lx.lemma}**: нет данных в Викисловаре (${ref?.skip ?? 'не найдено'})`); continue; }
    const diffs: string[] = [];
    if (ref.gender && ref.gender !== lx.gender) diffs.push(`род ${lx.gender} → ${ref.gender}`);
    for (const n of ['sg', 'pl'] as GNumber[])
      for (const c of CASES) {
        const a = fmtForms(lx.forms[n]?.[c]), b = fmtForms(ref.forms[n]?.[c]);
        if (a !== b) diffs.push(`${n}/${c}: ${a} → ${b}`);
      }
    if (diffs.length) r.push(`- **${lx.lemma}**: ${diffs.join('; ')}`);
  }
  r.push('', '## Подозрительные клетки', '');
  for (const c of candidates) if (c.suspicious.length) r.push(`- ${c.rank}. **${c.lemma}**: ${c.suspicious.join(' | ')}`);
  r.push('', '## Пропущены', '');
  for (const c of skipped) r.push(`- ${c.lemma} (частота #${c.freqRank}): ${c.skip}`);
  r.push('', '## Список', '');
  for (const c of candidates)
    r.push(`${c.rank}. ${c.lemma} — ${c.gender ?? '?'} — ${c.translation ?? '?'}${c.singularOnly ? ' — только ед. ч.' : ''} (частота #${c.freqRank})`);
  writeFileSync(join(OUT, 'report.md'), r.join('\n') + '\n');
  console.log(`готово: ${join(OUT, 'report.md')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
