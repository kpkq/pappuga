/**
 * Общие функции для скриптов, читающих pl.wiktionary.org (тексты — CC BY-SA 4.0).
 * Статьи и развёрнутые шаблоны кэшируются в node_modules/.cache/wiktionary.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Case } from '../src/modules/cases/types';

export const API = 'https://pl.wiktionary.org/w/api.php';
export const UA = 'PappugaGrammarTrainer/0.1 (educational; personal project)';
export const FREQ_PAGE = 'Indeks:Polski - Najpopularniejsze słowa 1-10000 wersja Jerzego Kazojcia';
export const CACHE = 'node_modules/.cache/wiktionary';

/** Пометки вариантов, которые не принимаем как правильный ответ. */
export const DROP_MARKS = /\{\{(daw|przest|rzad|reg|gw|poet|pot|potencjalnie|archaiczny|żart)\b/;

export const CASE_NAMES: Record<string, Case> = {
  Mianownik: 'M', Dopełniacz: 'D', Celownik: 'C', Biernik: 'B', Narzędnik: 'N', Miejscownik: 'Ms', Wołacz: 'W',
};

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const cacheFile = (title: string) => join(CACHE, encodeURIComponent(title) + '.txt');

export async function api(params: Record<string, string>): Promise<any> {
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
export async function fetchPages(titles: string[]): Promise<Map<string, string>> {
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

export async function frequencyList(): Promise<string[]> {
  const page = (await fetchPages([FREQ_PAGE])).get(FREQ_PAGE) ?? '';
  return [...page.matchAll(/^#\s*\[\[([^\]|]+)\]\]/gm)].map((m) => m[1].trim());
}

export function polishSection(wikitext: string, title: string): string | null {
  const re = new RegExp(`^==\\s*${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(\\{\\{język polski\\}\\}\\)\\s*==`, 'm');
  const m = re.exec(wikitext);
  if (!m) return null;
  const rest = wikitext.slice(m.index + m[0].length);
  const next = rest.search(/^==[^=]/m);
  return next >= 0 ? rest.slice(0, next) : rest;
}

export function block(section: string, name: string): string {
  const i = section.indexOf(`{{${name}}}`);
  if (i < 0) return '';
  const rest = section.slice(i + name.length + 4);
  const next = rest.search(/^\{\{[a-ząćęłńóśźż ]+\}\}/m);
  return next >= 0 ? rest.slice(0, next) : rest;
}

export interface Cell { forms: string[]; raw: string; suspicious: boolean }

export function cleanValue(raw: string): Cell {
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

export function russian(section: string, meaning: string): string | null {
  const t = block(section, 'tłumaczenia');
  const line = t.split('\n').find((l) => /^\*\s*rosyjski\s*:/.test(l));
  if (!line) return null;
  const re = new RegExp(`\\(${meaning.replace('.', '\\.')}[^)]*\\)\\s*([^;(]*)`);
  const part = re.exec(line)?.[1] ?? line;
  const m = /\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/.exec(part);
  return m ? m[1].replace(/[\u0300\u0301]/g, '') : null;
}

/** Входит ли значение «1.5» в метку шаблона «1.2-8» / «1.1, 1.5» / «1.1-3». */
export function covers(label: string, sense: string): boolean {
  const [sg, sn] = sense.split('.').map(Number);
  return label.split(',').some((part) => {
    const m = /^\s*(\d+)\.(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
    if (!m) return false;
    const g = Number(m[1]), a = Number(m[2]), b = m[3] ? Number(m[3]) : a;
    return g === sg && sn >= a && sn <= b;
  });
}

const args = process.argv.slice(2);
export const arg = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};

/** HTML развёрнутого шаблона в контексте статьи title (кэшируется). */
export async function expandTemplate(title: string, wikitext: string): Promise<string> {
  mkdirSync(CACHE, { recursive: true });
  const f = join(CACHE, 'expand_' + encodeURIComponent(title + '|' + wikitext).slice(0, 180) + '.txt');
  if (existsSync(f)) return readFileSync(f, 'utf8');
  const data = await api({ action: 'expandtemplates', prop: 'wikitext', title, text: wikitext });
  const out: string = data.expandtemplates?.wikitext ?? '';
  writeFileSync(f, out);
  await sleep(500);
  return out;
}
