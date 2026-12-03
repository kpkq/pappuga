/**
 * Частотные прилагательные с формами склонения из Викисловаря (pl.wiktionary.org).
 *
 *   npx tsx scripts/wiktionary-adjectives.ts [--top 100] [--out <dir>]
 *
 * 1. Идёт по частотному списку Казойця (как wiktionary-lexemes.ts) и оставляет слова, у которых
 *    первая часть речи в польском разделе — przymiotnik (местоимения-zaimek и EXCLUDE — мимо).
 * 2. В статье в {{odmiana}} нет самих форм, только {{odmiana-przymiotnik-polski|<stopień wyższy>}},
 *    поэтому шаблон разворачивается через API (action=expandtemplates) — формы берутся
 *    из таблицы, которую рисует сам Викисловарь. Своих правил склонения здесь нет.
 * 3. Добавляет EXTRA — слова вне частотного списка (без rank).
 * 4. Пишет candidates.json, adjectives.json (черновик для src/modules/cases/data) и report.md в --out.
 *
 * Статьи и развёрнутые шаблоны кэшируются в node_modules/.cache/wiktionary.
 * Тексты Викисловаря — CC BY-SA 4.0.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CASES, type Case } from '../src/modules/cases/types';
import {
  CASE_NAMES, arg, block, cleanValue, covers, expandTemplate, fetchPages, frequencyList, polishSection, russian,
} from './wiktionary-common';

/** В частотном списке это почти всегда не прилагательное в обычном смысле. */
const EXCLUDE = new Set([
  'były', // чаще — форма глагола być (byli/były)
  'gotów', 'pełen', 'winien', // краткие формы (есть gotowy, pełny)
  'spodni', // в частотный список попал из-за spodnie
  'rosły', 'pański', 'starczy', // редкие
  'wart', // особое склонение, Викисловарь даёт сомнительное wartego
  'cholerny', // ругательство
]);

/** Перевод, если из Викисловаря взялся неудачный (не то значение) или его нет. Формы не трогаем. */
const TRANSLATION_FIX: Record<string, string> = {
  prawdziwy: 'настоящий',
  pewny: 'уверенный',
  martwy: 'мёртвый',
  prosty: 'простой; прямой',
  spory: 'немалый',
  właściwy: 'подходящий, правильный',
  przystojny: 'красивый (о мужчине)',
  olbrzymi: 'огромный, гигантский',
  obecny: 'нынешний; присутствующий',
  łagodny: 'мягкий, кроткий',
  gwałtowny: 'резкий, бурный',
  delikatny: 'нежный, деликатный',
  ciekawy: 'интересный; любопытный',
  trudny: 'трудный',
  łatwy: 'лёгкий',
  rozległy: 'обширный',
  wściekły: 'взбешённый',
  zwykły: 'обычный',
  nieszczęśliwy: 'несчастный',
  nieznajomy: 'незнакомый',
  wyraźny: 'чёткий, явный',
  nagi: 'голый',
  dawny: 'давний, прежний',
  godny: 'достойный',
  niebieski: 'голубой, синий',
};

/**
 * Бытовые прилагательные, которых нет в частотном списке (корпус литературный: mały, polski, pierwszy
 * в нём отсутствуют) или которые стоят далеко за топом. Формы — тоже из Викисловаря; rank у них нет,
 * поэтому в «Топ-N» они не попадают, только в «Все».
 */
const EXTRA = [
  'mały', 'polski', 'biały', 'gorący', 'pierwszy', 'cały', 'angielski', 'dzisiejszy',
  'zmęczony', 'zajęty', 'otwarty', 'zamknięty',
  'tani', 'łatwy', 'brzydki', 'nudny', 'smaczny', 'wczesny', 'późny',
];

const TOP = Number(arg('--top', '150'));
const OUT = arg('--out', 'scripts/out');

/** Столбцы таблицы Викисловаря: ед. ч. mos/mzw, mrz, ż, n; мн. ч. mos, nmos. */
const COLUMNS = ['sg:m-anim', 'sg:m-inan', 'sg:f', 'sg:n', 'pl:m-pers', 'pl:other'] as const;
type Column = (typeof COLUMNS)[number];
type Forms = Record<Column, Record<Case, string | string[]>>;

export interface AdjCandidate {
  /** Место среди частотных прилагательных; null — слово из EXTRA */
  rank: number | null;
  freqRank: number | null;
  lemma: string;
  posLine: string;
  translation: string | null;
  comparative: string | null;
  forms: Forms | null;
  suspicious: string[];
  skip?: string;
}

/** Шаблоны {{odmiana-przymiotnik-polski|…}} с метками значений «(1.1-4)». */
function adjTemplates(text: string): { label: string; tpl: string }[] {
  const out: { label: string; tpl: string }[] = [];
  for (const m of text.matchAll(/\{\{odmiana-przymiotnik-polski[^{}]*\}\}/g)) {
    const lineStart = text.lastIndexOf('\n', m.index!) + 1;
    const label = /^:\s*\(([\d.,\s-]+)\)/.exec(text.slice(lineStart, m.index))?.[1] ?? '';
    out.push({ label, tpl: m[0] });
  }
  return out;
}

const stripHtml = (s: string) =>
  s
    .replace(/<templatestyles[^>]*\/>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();

/**
 * Первая таблица «odmiana adj» из развёрнутого шаблона (вложенная таблица — stopień wyższy — отбрасывается).
 * Строки: падеж + ячейки с colspan, которые раскладываем на 6 столбцов.
 */
export function parseAdjTable(html: string): { forms: Forms; suspicious: string[] } | string {
  const start = html.indexOf('<table class="wikitable odmiana adj"');
  if (start < 0) return 'в развёрнутом шаблоне нет таблицы';
  const nested = html.indexOf('<table', start + 6);
  const table = html.slice(start, nested > 0 ? nested : undefined);
  const forms = {} as Record<Column, Partial<Record<Case, string | string[]>>>;
  for (const col of COLUMNS) forms[col] = {};
  const suspicious: string[] = [];
  for (const row of table.split('<tr>').slice(1)) {
    const cells = [...row.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)];
    if (cells.length < 2) continue;
    const c = CASE_NAMES[stripHtml(cells[0][2]).replace(/\[\[|\]\]/g, '').replace(/^./, (x) => x.toUpperCase())];
    if (!c) continue;
    let col = 0;
    for (const [, attrs, inner] of cells.slice(1)) {
      const span = Number(/colspan="(\d+)"/.exec(attrs)?.[1] ?? 1);
      const cell = cleanValue(stripHtml(inner));
      for (let k = 0; k < span && col < COLUMNS.length; k++, col++) {
        const name = COLUMNS[col];
        if (cell.forms.length === 0) continue;
        forms[name][c] = cell.forms.length === 1 ? cell.forms[0] : cell.forms;
        if (cell.suspicious && k === 0) suspicious.push(`${name}/${c}: ${cell.raw}`);
      }
    }
    if (col !== COLUMNS.length) suspicious.push(`${c}: ${col} столбцов вместо ${COLUMNS.length}`);
  }
  for (const col of COLUMNS) {
    const missing = CASES.filter((c) => forms[col][c] === undefined);
    if (missing.length) return `нет форм ${col}: ${missing.join(', ')}`;
  }
  return { forms: forms as Forms, suspicious };
}

/**
 * strict — слово из частотного списка: прилагательным должна быть первая часть речи.
 * Иначе (EXTRA) — берём первое значение-прилагательное, в том числе imiesłów przymiotnikowy (zmęczony).
 */
export async function analyse(
  title: string,
  wikitext: string,
  strict = true,
): Promise<Omit<AdjCandidate, 'rank' | 'freqRank'> | null> {
  const sec = polishSection(wikitext, title);
  if (!sec) return null;
  const lines = block(sec, 'znaczenia').split('\n');
  const isPos = (l: string) => /^''[^']/.test(l);
  const isAdj = (l: string) => /^(przymiotnik|imiesłów przymiotnikowy)/.test(l.replace(/'/g, '').trim()) && !/zaimek/.test(l);
  const posIdx = strict ? lines.findIndex(isPos) : lines.findIndex((l) => isPos(l) && isAdj(l));
  if (posIdx < 0 || !isAdj(lines[posIdx])) return null;
  const posLine = lines[posIdx].replace(/'/g, '').trim();
  const sense = /^:\s*\((\d+\.\d+)\)/.exec(lines.slice(posIdx + 1).find((l) => /^:\s*\(/.test(l)) ?? '')?.[1] ?? '1.1';
  const base = { lemma: title, posLine, translation: TRANSLATION_FIX[title] ?? russian(sec, sense), comparative: null, suspicious: [] as string[] };
  const tpls = adjTemplates(block(sec, 'odmiana'));
  const chosen = tpls.find((t) => covers(t.label, sense)) ?? tpls[0];
  if (!chosen) return { ...base, forms: null, skip: 'нет шаблона odmiana-przymiotnik-polski' };
  const comp = /\|\s*([^|}]+)\s*\}\}$/.exec(chosen.tpl)?.[1]?.trim() ?? null;
  const parsed = parseAdjTable(await expandTemplate(title, chosen.tpl));
  if (typeof parsed === 'string') return { ...base, comparative: comp, forms: null, skip: parsed };
  const lemmaForm = parsed.forms['sg:m-anim'].M;
  if (lemmaForm !== title) parsed.suspicious.push(`M ед. ч. «${lemmaForm}» ≠ лемма`);
  if (tpls.length > 1) parsed.suspicious.push(`шаблонов: ${tpls.length}, взят «${chosen.label}»`);
  return {
    ...base,
    comparative: comp && comp !== 'brak' ? comp : null,
    forms: parsed.forms,
    suspicious: [...base.suspicious, ...parsed.suspicious],
  };
}

const show = (v: string | string[]) => (Array.isArray(v) ? v.join(' / ') : v);

async function main() {
  const freq = await frequencyList();
  if (freq.length < 1000) throw new Error('частотный список не распознан');
  const candidates: AdjCandidate[] = [];
  const skipped: AdjCandidate[] = [];
  const words = freq.map((w, i) => ({ w, i })).filter(({ w }) => /^[a-ząćęłńóśźż]+$/.test(w) && !EXCLUDE.has(w));
  for (let i = 0; i < words.length && candidates.length < TOP; i += 50) {
    const batch = words.slice(i, i + 50);
    const pages = await fetchPages(batch.map((b) => b.w));
    for (const { w, i: fi } of batch) {
      if (candidates.length >= TOP) break;
      const a = await analyse(w, pages.get(w) ?? '');
      if (!a) continue;
      const c = { rank: 0, freqRank: fi + 1, ...a };
      if (a.skip) skipped.push(c);
      else candidates.push({ ...c, rank: candidates.length + 1 });
    }
    process.stdout.write(`\rпроверено ${Math.min(i + 50, words.length)} слов, прилагательных ${candidates.length}`);
  }
  process.stdout.write('\n');

  const have = new Set(candidates.map((c) => c.lemma));
  const inTop = have.size;
  const extraDup = EXTRA.filter((w) => have.has(w));
  const extra = EXTRA.filter((w) => !have.has(w));
  const extraPages = await fetchPages(extra);
  for (const w of extra) {
    const a = await analyse(w, extraPages.get(w) ?? '', false);
    const c: AdjCandidate = {
      rank: null,
      freqRank: null,
      ...(a ?? {
        lemma: w, posLine: '', translation: null, comparative: null, forms: null, suspicious: [],
        skip: 'не прилагательное (или местоимение) по Викисловарю',
      }),
    };
    (c.skip ? skipped : candidates).push(c);
  }
  const extraIn = candidates.length - inTop;

  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'adj-candidates.json'), JSON.stringify({ candidates, skipped }, null, 1));
  const draft = candidates.map((c) => ({
    lemma: c.lemma, translation: c.translation ?? '', ...(c.rank ? { rank: c.rank } : {}), forms: c.forms,
  }));
  writeFileSync(join(OUT, 'adjectives.json'), JSON.stringify(draft, null, 2) + '\n');

  const r: string[] = ['# Прилагательные из Викисловаря', '', `Прилагательных: ${candidates.length} (топ: ${inTop}, из ручного списка: ${extraIn}), пропущено: ${skipped.length}`, ''];
  if (extraDup.length) r.push(`Из ручного списка уже в топе: ${extraDup.join(', ')}`, '');
  r.push('## Подозрительные клетки', '');
  for (const c of candidates) if (c.suspicious.length) r.push(`- ${c.rank ?? '—'}. **${c.lemma}**: ${c.suspicious.join(' | ')}`);
  r.push('', '## Без перевода', '');
  for (const c of candidates) if (!c.translation) r.push(`- ${c.rank ?? '—'}. ${c.lemma}`);
  r.push('', '## Пропущены', '');
  for (const c of skipped) r.push(`- ${c.lemma} (${c.freqRank ? `частота #${c.freqRank}` : 'ручной список'}): ${c.skip}`);
  r.push('', '## Список', '', '| # | лемма | перевод | мн. ч. mos | Р. ед. ж. | Т. мн. | частота |', '|---|---|---|---|---|---|---|');
  for (const c of candidates) {
    const f = c.forms!;
    r.push(`| ${c.rank ?? '—'} | ${c.lemma} | ${c.translation ?? '?'} | ${show(f['pl:m-pers'].M)} | ${show(f['sg:f'].D)} | ${show(f['pl:other'].N)} | ${c.freqRank ? `#${c.freqRank}` : 'ручной'} |`);
  }
  writeFileSync(join(OUT, 'adj-report.md'), r.join('\n') + '\n');
  console.log(`готово: ${join(OUT, 'adj-report.md')}`);
}

// импортируется и как модуль (разовые выборки форм) — main только при прямом запуске
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((e) => { console.error(e); process.exit(1); });
