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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CASES, type Case, type Gender, type GNumber, type Lexeme } from '../src/modules/cases/types';

const API = 'https://pl.wiktionary.org/w/api.php';
const UA = 'PappugaGrammarTrainer/0.1 (educational; personal project)';
const FREQ_PAGE = 'Indeks:Polski - Najpopularniejsze słowa 1-10000 wersja Jerzego Kazojcia';
const CACHE = 'node_modules/.cache/wiktionary';

/** В частотном списке это почти всегда не существительное (предлог, наречие, прилагательное…). */
const EXCLUDE = new Set([
  'miał', 'bez', 'niż', 'swoje', 'zbyt', 'poza', 'jutro', 'lada', 'rad', 'pat', 'bob', 'głąb', 'obcy',
  'cześć', 'hrabia', 'zdecydowanie', 'cholera', 'koło', 'szkoda', 'stanie', 'ucha', 'gorąco', 'zimno', 'lewo', 'mary',
]);
/** Какое значение брать, если первое не то (номер значения в статье, как «(1.5)»). */
const PREFER_SENSE: Record<string, string> = { pokój: '1.5' };
/** Пометки вариантов, которые не принимаем как правильный ответ. */
const DROP_MARKS = /\{\{(daw|przest|rzad|reg|gw|poet|pot|potencjalnie|archaiczny|żart)\b/;

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const TOP = Number(arg('--top', '300'));
const OUT = arg('--out', 'scripts/out');

const CASE_NAMES: Record<string, Case> = {
  Mianownik: 'M', Dopełniacz: 'D', Celownik: 'C', Biernik: 'B', Narzędnik: 'N', Miejscownik: 'Ms', Wołacz: 'W',
};
const GENDERS: [RegExp, Gender][] = [
  [/męskoosobow/, 'm-pers'],
  [/męskozwierzęc/, 'm-anim'],
  [/męskorzeczow/, 'm-inan'],
  [/żeńsk/, 'f'],
  [/nijak/, 'n'],
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cacheFile = (title: string) => join(CACHE, encodeURIComponent(title) + '.txt');

async function api(params: Record<string, string>): Promise<any> {
  const url = API + '?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  let status = 0;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return res.json();
    status = res.status;
    const retryAfter = Number(res.headers.get('retry-after')) || 0;
    await sleep(Math.max(retryAfter * 1000, 5000 * (attempt + 1)));
  }
  throw new Error(`API error ${status}: ${url.slice(0, 120)}…`);
}

/** Викитекст статей; пустая строка — статьи нет. */
async function fetchPages(titles: string[]): Promise<Map<string, string>> {
  mkdirSync(CACHE, { recursive: true });
  const out = new Map<string, string>();
  const missing = titles.filter((t) => {
    const f = cacheFile(t);
    if (existsSync(f)) out.set(t, readFileSync(f, 'utf8'));
    return !existsSync(f);
  });
  for (let i = 0; i < missing.length; i += 50) {
    const batch = missing.slice(i, i + 50);
    const data = await api({
      action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: batch.join('|'),
    });
    const got = new Map<string, string>();
    for (const p of data.query?.pages ?? []) got.set(p.title, p.revisions?.[0]?.slots?.main?.content ?? '');
    for (const n of data.query?.normalized ?? []) if (got.has(n.to)) got.set(n.from, got.get(n.to)!);
    for (const t of batch) {
      const text = got.get(t) ?? '';
      writeFileSync(cacheFile(t), text);
      out.set(t, text);
    }
    await sleep(1500);
  }
  return out;
}

async function frequencyList(): Promise<string[]> {
  const page = (await fetchPages([FREQ_PAGE])).get(FREQ_PAGE) ?? '';
  return [...page.matchAll(/^#\s*\[\[([^\]|]+)\]\]/gm)].map((m) => m[1].trim());
}

function polishSection(wikitext: string, title: string): string | null {
  const re = new RegExp(`^==\\s*${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(\\{\\{język polski\\}\\}\\)\\s*==`, 'm');
  const m = re.exec(wikitext);
  if (!m) return null;
  const rest = wikitext.slice(m.index + m[0].length);
  const next = rest.search(/^==[^=]/m);
  return next >= 0 ? rest.slice(0, next) : rest;
}

function block(section: string, name: string): string {
  const i = section.indexOf(`{{${name}}}`);
  if (i < 0) return '';
  const rest = section.slice(i + name.length + 4);
  const next = rest.search(/^\{\{[a-ząćęłńóśźż ]+\}\}/m);
  return next >= 0 ? rest.slice(0, next) : rest;
}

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

interface Cell { forms: string[]; raw: string; suspicious: boolean }

function cleanValue(raw: string): Cell {
  const base = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/\blub\b/g, '/')
    // «żołnierzy ({{daw}} żołnierzów)» — устаревший вариант в скобках выбрасываем целиком
    .replace(/\(\s*\{\{(daw|przest|rzad|reg|gw|poet|pot|archaiczny)[^)]*\)/g, '')
    .trim();
  const parts = base.split(/\s*[\/,;]\s*/).filter((p) => p.trim());
  const forms: string[] = [];
  let suspicious = false;
  // «{{daw}} / {{książk}} dżdżu»: пометка без формы относится и к следующему варианту
  let carryDrop = false;
  for (const p of parts) {
    const bare = p.replace(/\{\{[^}]*\}\}/g, '').trim();
    if (DROP_MARKS.test(p) || carryDrop) {
      carryDrop = !bare;
      continue;
    }
    const marked = /\{\{|\(/.test(p);
    const f = p.replace(/\{\{[^}]*\}\}/g, '').replace(/\([^)]*\)/g, '').replace(/[{}()]/g, '').trim();
    if (!f) continue;
    if (marked) suspicious = true;
    if (!/^[a-ząćęłńóśźż-]+$/i.test(f)) suspicious = true;
    if (!forms.includes(f)) forms.push(f);
  }
  return { forms, raw: raw.trim(), suspicious };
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

function russian(section: string, meaning: string): string | null {
  const t = block(section, 'tłumaczenia');
  const line = t.split('\n').find((l) => /^\*\s*rosyjski\s*:/.test(l));
  if (!line) return null;
  const re = new RegExp(`\\(${meaning.replace('.', '\\.')}[^)]*\\)\\s*([^;(]*)`);
  const part = re.exec(line)?.[1] ?? line;
  const m = /\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/.exec(part);
  return m ? m[1].replace(/[\u0300\u0301]/g, '') : null;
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

/** Входит ли значение «1.5» в метку шаблона «1.2-8» / «1.1, 1.5» / «1.1-3». */
function covers(label: string, sense: string): boolean {
  const [sg, sn] = sense.split('.').map(Number);
  return label.split(',').some((part) => {
    const m = /^\s*(\d+)\.(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
    if (!m) return false;
    const g = Number(m[1]), a = Number(m[2]), b = m[3] ? Number(m[3]) : a;
    return g === sg && sn >= a && sn <= b;
  });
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

async function main() {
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
