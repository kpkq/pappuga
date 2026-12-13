/**
 * Частотные глаголы с формами наклонений из Викисловаря (pl.wiktionary.org). SPEC §16.1.
 *
 *   npx tsx scripts/wiktionary-verbs.ts [--top 100] [--out <dir>]
 *
 * 1. Идёт по частотному списку Казойця и оставляет слова, у которых первая часть речи в польском
 *    разделе — czasownik.
 * 2. В статье в {{odmiana}} — только основы ({{odmiana-czasownik-polski|robić=pisać|…}}), поэтому шаблон
 *    разворачивается через API (action=expandtemplates) — формы берутся из таблицы, которую рисует
 *    сам Викисловарь. Своих правил спряжения здесь нет. Берётся шаблон первого значения без «się».
 * 3. Из таблицы: czas teraźniejszy (у сов. вида — простое будущее), tryb rozkazujący, tryb przypuszczający
 *    (только синтетические формы: zrobiłbym, без «byłbym zrobił»; формы-«потенциальные» — нет).
 * 4. Добавляет EXTRA — бытовые глаголы вне топа (без rank).
 * 5. Пишет verbs.json (черновик для src/modules/verbs/data) и verbs-report.md в --out.
 *
 * Статьи и развёрнутые шаблоны кэшируются в node_modules/.cache/wiktionary. Тексты Викисловаря — CC BY-SA 4.0.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  COND_CELLS, IMP_CELLS, PAST_CELLS, PRES_CELLS, type Aspect, type CondCell, type FormValue, type ImpCell, type PastCell,
  type PresCell, type Verb,
} from '../src/modules/verbs/types';
import { arg, block, covers, expandTemplate, fetchPages, frequencyList, polishSection, russian } from './wiktionary-common';

/** В частотном списке, но для тренажёра наклонений не годятся. */
const EXCLUDE = new Set<string>([
  'powinien', // не глагол с обычной таблицей
  'widać', 'słychać', // безличные: «видно», «слышно» — таблица у них формальная
]);

/** Перевод, если из Викисловаря взялся неудачный или его нет. Формы не трогаем. */
const TRANSLATION_FIX: Record<string, string> = {
  uważać: 'считать; быть внимательным',
  gotować: 'готовить (еду); варить',
  oglądać: 'смотреть, рассматривать',
  'przyznać': 'признать',
  'wyobrazić': 'представить (себе)',
  'zaczekać': 'подождать',
  'wysłać': 'отправить',
  'zadzwonić': 'позвонить',
  'usiąść': 'сесть',
  'poznać': 'познакомиться; узнать',
  'zatrzymać': 'остановить',
  'zachować': 'сохранить',
  'utrzymać': 'удержать',
  'opuścić': 'покинуть; опустить',
  'okazać': 'проявить, показать',
  'udać': 'притвориться, изобразить',
  'nauczyć': 'научить',
  'podnieść': 'поднять',
  'uczynić': 'сделать (книжн.)',
  'zdobyć': 'добыть, завоевать',
  okazywać: 'проявлять, показывать',
  dzwonić: 'звонить',
  zatrzymywać: 'останавливать',
  ukrywać: 'скрывать',
  powstrzymywać: 'сдерживать',
};

/**
 * Видовая пара для запрета (nie + повелительное пары), если Викисловарь даёт книжную или редкую:
 * в жизни «не говори» — nie mów, а не nie powiadaj. Формы пары всё равно — из её таблицы.
 */
const PAIR_FIX: Record<string, string> = {
  powiedzieć: 'mówić',
  spojrzeć: 'patrzeć', // nie patrz, а не nie spoglądaj
  // у этих в строке части речи пары нет (brak) — берём обычную
  napisać: 'pisać',
  przeczytać: 'czytać',
  'zjeść': 'jeść',
  pojechać: 'jechać',
  zadzwonić: 'dzwonić',
  zapytać: 'pytać',
  'wysłać': 'wysyłać',
  odpowiedzieć: 'odpowiadać',
  'wejść': 'wchodzić',
};

/**
 * Совершенный вид, у которого запрет с парой звучит неестественно (или пара — другое значение):
 * пара в данные не пишется, заданий «запрет» у глагола нет.
 */
const NO_NEG = new Set<string>([
  'znaleźć', 'zrozumieć', 'poznać', 'przyznać', 'wyobrazić', 'zdobyć', 'zachować', 'dotrzeć', 'pozostać', 'spotkać',
]);

/** Бытовые глаголы вне топа частотного списка (формы — тоже из Викисловаря). */
const EXTRA = [
  'zamknąć', 'otworzyć', 'zadzwonić', 'kupić', 'zapłacić', 'poczekać', 'zaczekać', 'usiąść', 'pomóc', 'przynieść',
  'pokazać', 'zapytać', 'posłuchać', 'napisać', 'przeczytać', 'zjeść', 'wypić', 'sprzątać', 'gotować', 'pracować',
  'odpocząć', 'spróbować', 'wysłać', 'sprawdzić', 'włączyć', 'wyłączyć', 'pamiętać', 'zapomnieć', 'pojechać', 'wrócić',
];

const TOP = Number(arg('--top', '100'));
const OUT = arg('--out', 'scripts/out');

export interface VerbCandidate {
  rank: number | null;
  freqRank: number | null;
  lemma: string;
  posLine: string;
  translation: string | null;
  aspect: Aspect | null;
  pres: Partial<Record<PresCell, FormValue>>;
  imp: Partial<Record<ImpCell, FormValue>>;
  cond: Partial<Record<CondCell, FormValue>>;
  past: Partial<Record<PastCell, FormValue>>;
  /** Видовая пара из строки части речи: ({{ndk}} [[zamykać]]) */
  pair: string | null;
  suspicious: string[];
  skip?: string;
}

/**
 * Шаблоны {{odmiana-czasownik-polski …}} с метками значений «(1.1-4)». Внутри бывают вложенные
 * шаблоны-пометки ({{rzad}} otwarłem), поэтому конец ищем по балансу скобок.
 */
function verbTemplates(text: string): { label: string; tpl: string }[] {
  const out: { label: string; tpl: string }[] = [];
  const START = '{{odmiana-czasownik-polski';
  for (let i = text.indexOf(START); i >= 0; i = text.indexOf(START, i + START.length)) {
    let depth = 0;
    let end = -1;
    for (let j = i; j < text.length - 1; j++) {
      if (text.startsWith('{{', j)) {
        depth++;
        j++;
      } else if (text.startsWith('}}', j)) {
        depth--;
        j++;
        if (depth === 0) {
          end = j + 1;
          break;
        }
      }
    }
    if (end < 0) break;
    const lineStart = text.lastIndexOf('\n', i) + 1;
    const label = /^:\s*\(([\d.,\s-]+)\)/.exec(text.slice(lineStart, i))?.[1] ?? '';
    out.push({ label, tpl: text.slice(i, end) });
  }
  return out;
}

/** «| się = się» — возвратное значение; пустое «| się =» бывает и у обычных глаголов. */
const hasSie = (tpl: string) => /\|\s*się\s*=\s*się/.test(tpl);

/** Текст клетки: ссылки → подпись, теги прочь, пробелы схлопнуты. */
const cellText = (html: string) =>
  html
    .replace(/<templatestyles[^>]*\/>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const WORD = /^[a-ząćęłńóśźż]+$/;

/**
 * Варианты формы в клетке. Части клетки разделены <br/> (у условного вторая — аналитическая
 * «byłbym zrobił», её не берём), внутри части — запятой или «/». niech — допустимо как первое слово.
 */
function cellForms(html: string, mood: 'pres' | 'imp' | 'cond'): { forms: string[]; note?: string } {
  if (/potential-form/.test(html)) return { forms: [], note: 'потенциальная' };
  const parts = html.split(/<br\s*\/?>/);
  const forms: string[] = [];
  let note: string | undefined;
  for (const part of parts) {
    if (mood === 'cond' && /\[\[być\|/.test(part)) continue; // аналитическая форма
    for (const raw of cellText(part).split(/\s*[,/;]\s*/)) {
      const f = raw.replace(/\(.*?\)/g, '').trim().toLowerCase();
      if (!f || f === '—' || f === '-') continue;
      const words = f.split(' ');
      const ok = mood === 'imp' && words[0] === 'niech' ? words.length === 2 && WORD.test(words[1]) : words.length === 1 && WORD.test(f);
      if (!ok) {
        note = `«${f}»`;
        continue;
      }
      if (!forms.includes(f)) forms.push(f);
    }
  }
  return { forms, note };
}

const SECTIONS: Record<string, 'pres' | 'imp' | 'cond' | 'past'> = {
  'czas przeszły': 'past',
  'czas teraźniejszy': 'pres',
  // у совершенного вида на месте настоящего — простое будущее (zrobię, zrobisz…)
  'czas przyszły prosty': 'pres',
  'tryb rozkazujący': 'imp',
  'tryb przypuszczający': 'cond',
};

/**
 * Разбор развёрнутой таблицы: строки по порядку, раздел — по заголовку строки
 * («czas teraźniejszy», «tryb rozkazujący», «tryb przypuszczający»), род — по подзаголовку m / ż / n.
 * Клетки с rowspan во мн. ч. (ż + n) относятся к «прочим» — они стоят в строке ż.
 */
export function parseVerbTable(html: string) {
  const pres: Partial<Record<PresCell, FormValue>> = {};
  const imp: Partial<Record<ImpCell, FormValue>> = {};
  const cond: Partial<Record<CondCell, FormValue>> = {};
  const past: Partial<Record<PastCell, FormValue>> = {};
  const suspicious: string[] = [];
  let section: 'pres' | 'imp' | 'cond' | 'past' | null = null;
  const put = (v: string[]): FormValue => (v.length === 1 ? v[0] : v);
  for (const row of html.split('<tr>').slice(1)) {
    const ths = [...row.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1]);
    let gender: 'm' | 'f' | 'n' | null = null;
    for (const th of ths) {
      const g = /data-expanded="rodzaj (męski|żeński|nijaki)"/.exec(th)?.[1];
      if (g) gender = g === 'męski' ? 'm' : g === 'żeński' ? 'f' : 'n';
      else {
        const name = cellText(th).toLowerCase();
        if (name) section = SECTIONS[name] ?? null;
      }
    }
    if (!section) continue;
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (!tds.length) continue;
    if (section === 'pres' || section === 'imp') {
      const sec = section;
      if (tds.length !== 6) {
        suspicious.push(`${section}: ${tds.length} клеток вместо 6`);
        continue;
      }
      PRES_CELLS.forEach((cell, i) => {
        const { forms, note } = cellForms(tds[i], sec);
        if (section === 'pres') {
          if (forms.length) pres[cell] = put(forms);
          else suspicious.push(`pres ${cell}: ${note ?? 'пусто'}`);
        } else if ((IMP_CELLS as readonly string[]).includes(cell)) {
          // в 3 лице — только с niech, во 2 и 1 мн. — без
          const want = cell.startsWith('3');
          const good = forms.filter((f) => f.startsWith('niech ') === want);
          if (good.length) imp[cell as ImpCell] = put(good);
          else if (note) suspicious.push(`imp ${cell}: ${note}`);
        }
      });
    } else if (section === 'past') {
      // нужны только формы 3 лица: m — ед. 3 и мн. 3 (м.-личн.), ż — ед. 3 и мн. 3 (прочие), n — ед. 3
      const cells: [number, PastCell][] =
        gender === 'm' ? [[2, '3sg:m'], [5, '3pl:m-pers']] : gender === 'f' ? [[2, '3sg:f'], [5, '3pl:other']] : gender === 'n' ? [[2, '3sg:n']] : [];
      for (const [i, cell] of cells) {
        if (tds[i] === undefined) continue;
        const { forms, note } = cellForms(tds[i], 'pres');
        if (forms.length) past[cell] = put(forms);
        else suspicious.push(`past ${cell}: ${note ?? 'пусто'}`);
      }
    } else if (gender) {
      // m: 6 клеток (ед. 1–3, мн. 1–3 м.-личн.); ż: 6 (ед. 1–3, мн. 1–3 прочие); n: 3 (ед. 1–3)
      const cells: (CondCell | null)[] =
        gender === 'm'
          ? ['1sg:m', '2sg:m', '3sg:m', '1pl:m-pers', '2pl:m-pers', '3pl:m-pers']
          : gender === 'f'
            ? ['1sg:f', '2sg:f', '3sg:f', '1pl:other', '2pl:other', '3pl:other']
            : [null, null, '3sg:n'];
      cells.forEach((cell, i) => {
        if (!cell || tds[i] === undefined) return;
        const { forms, note } = cellForms(tds[i], 'cond');
        if (forms.length) cond[cell] = put(forms);
        else suspicious.push(`cond ${cell}: ${note ?? 'пусто'}`);
      });
    }
  }
  return { pres, imp, cond, past, suspicious };
}

/**
 * strict — слово из частотного списка: глаголом должна быть первая часть речи.
 * Иначе (EXTRA) — первое значение-глагол.
 */
export async function analyse(title: string, wikitext: string, strict = true): Promise<Omit<VerbCandidate, 'rank' | 'freqRank'> | null> {
  const sec = polishSection(wikitext, title);
  if (!sec) return null;
  const lines = block(sec, 'znaczenia').split('\n');
  const isPos = (l: string) => /^''[^']/.test(l);
  const isVerb = (l: string) => /^czasownik/.test(l.replace(/'/g, '').trim()) && !/nieosobowy/.test(l);
  const posIdx = strict ? lines.findIndex(isPos) : lines.findIndex((l) => isPos(l) && isVerb(l));
  if (posIdx < 0 || !isVerb(lines[posIdx])) return null;
  const posLine = lines[posIdx].replace(/'/g, '').trim();
  const pairM = /\(\{\{(?:ndk|dk)\}\}\s*\[\[([^\]|]+)\]\]/.exec(lines[posIdx]);
  const pair = PAIR_FIX[title] ?? pairM?.[1]?.trim() ?? null;
  const empty = { pres: {}, imp: {}, cond: {}, past: {}, pair, suspicious: [] as string[] };
  const tpls = verbTemplates(block(sec, 'odmiana')).filter((t) => !hasSie(t.tpl));
  const sense = /^:\s*\((\d+\.\d+)\)/.exec(lines.slice(posIdx + 1).find((l) => /^:\s*\(/.test(l)) ?? '')?.[1] ?? '1.1';
  const chosen = tpls.find((t) => covers(t.label, sense)) ?? tpls[0];
  const base = { lemma: title, posLine, translation: TRANSLATION_FIX[title] ?? russian(sec, chosen ? firstSense(chosen.label, sense) : sense) };
  if (!chosen) return { ...base, aspect: null, ...empty, skip: 'нет шаблона odmiana-czasownik-polski без się' };
  const dk = /\|\s*dokonany\s*=\s*(tak|nie)/.exec(chosen.tpl)?.[1];
  const aspect: Aspect | null = dk === 'tak' ? 'pf' : dk === 'nie' ? 'impf' : null;
  const parsed = parseVerbTable(await expandTemplate(title, chosen.tpl));
  const missing = [
    ...PRES_CELLS.filter((c) => parsed.pres[c] === undefined).map((c) => `pres ${c}`),
    ...PAST_CELLS.filter((c) => parsed.past[c] === undefined).map((c) => `past ${c}`),
    ...COND_CELLS.filter((c) => parsed.cond[c] === undefined).map((c) => `cond ${c}`),
  ];
  const skip = !aspect ? 'вид не указан в шаблоне' : missing.length ? `нет форм: ${missing.join(', ')}` : undefined;
  if (tpls.length > 1) parsed.suspicious.push(`шаблонов без się: ${tpls.length}, взят «${chosen.label}»`);
  return { ...base, aspect, pair, ...parsed, ...(skip ? { skip } : {}) };
}

/** Первое значение из метки шаблона («1.1-4» → «1.1»), чтобы перевод был к тому же значению. */
const firstSense = (label: string, fallback: string) => /(\d+\.\d+)/.exec(label)?.[1] ?? fallback;

const show = (v: FormValue | undefined) => (v === undefined ? '—' : Array.isArray(v) ? v.join(' / ') : v);

async function main() {
  const freq = await frequencyList();
  if (freq.length < 1000) throw new Error('частотный список не распознан');
  const candidates: VerbCandidate[] = [];
  const skipped: VerbCandidate[] = [];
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
    process.stdout.write(`\rпроверено ${Math.min(i + 50, words.length)} слов, глаголов ${candidates.length}`);
  }
  process.stdout.write('\n');

  const have = new Set(candidates.map((c) => c.lemma));
  const inTop = have.size;
  const extraDup = EXTRA.filter((w) => have.has(w));
  const extra = EXTRA.filter((w) => !have.has(w));
  const extraPages = await fetchPages(extra);
  for (const w of extra) {
    const a = await analyse(w, extraPages.get(w) ?? '', false);
    const c: VerbCandidate = {
      rank: null,
      freqRank: null,
      ...(a ?? { lemma: w, posLine: '', translation: null, aspect: null, pres: {}, imp: {}, cond: {}, past: {}, pair: null, suspicious: [], skip: 'не глагол по Викисловарю' }),
    };
    (c.skip ? skipped : candidates).push(c);
  }

  // видовые пары совершенного вида, которых нет в списке, — для заданий «запрет» (nie + повелительное пары)
  const listed = new Set(candidates.map((c) => c.lemma));
  const partnersNeeded = [
    ...new Set(candidates.filter((c) => c.aspect === 'pf' && c.pair && !NO_NEG.has(c.lemma) && !listed.has(c.pair)).map((c) => c.pair!)),
  ];
  const partnerPages = await fetchPages(partnersNeeded);
  const partners: VerbCandidate[] = [];
  for (const w of partnersNeeded) {
    const a = await analyse(w, partnerPages.get(w) ?? '', false);
    if (a && !a.skip) partners.push({ rank: null, freqRank: null, ...a });
    else skipped.push({ rank: null, freqRank: null, ...(a ?? { lemma: w, posLine: '', translation: null, aspect: null, pres: {}, imp: {}, cond: {}, past: {}, pair: null, suspicious: [] }), skip: `парный: ${a?.skip ?? 'не глагол'}` });
  }
  candidates.push(...partners);
  const byLemma = new Map(candidates.map((c) => [c.lemma, c]));
  // пара пишется, только если она есть в списке, вид противоположный и у сов. вида нет запрета NO_NEG
  const pairOf = (c: VerbCandidate): string | undefined => {
    const p = c.pair ? byLemma.get(c.pair) : undefined;
    if (!p || p.aspect === c.aspect || NO_NEG.has(c.aspect === 'pf' ? c.lemma : p.lemma)) return undefined;
    return p.lemma;
  };

  mkdirSync(OUT, { recursive: true });
  const draft: Verb[] = candidates.map((c) => ({
    lemma: c.lemma,
    translation: c.translation ?? '',
    aspect: c.aspect!,
    ...(c.rank ? { rank: c.rank } : {}),
    ...(pairOf(c) ? { pair: pairOf(c) } : {}),
    pres: c.pres as Verb['pres'],
    past: c.past as Verb['past'],
    ...(Object.keys(c.imp).length ? { imp: c.imp } : {}),
    cond: c.cond as Verb['cond'],
  }));
  writeFileSync(join(OUT, 'verbs.json'), JSON.stringify(draft, null, 2) + '\n');

  const r: string[] = [
    '# Глаголы из Викисловаря', '',
    `Глаголов: ${candidates.length} (топ: ${inTop}, из ручного списка: ${candidates.length - inTop - partners.length}, парных: ${partners.length}), пропущено: ${skipped.length}`, '',
  ];
  if (extraDup.length) r.push(`Из ручного списка уже в топе: ${extraDup.join(', ')}`, '');
  r.push('## Подозрительные клетки', '');
  for (const c of candidates) if (c.suspicious.length) r.push(`- ${c.rank ?? '—'}. **${c.lemma}**: ${c.suspicious.join(' | ')}`);
  r.push('', '## Без перевода', '');
  for (const c of candidates) if (!c.translation) r.push(`- ${c.rank ?? '—'}. ${c.lemma}`);
  r.push('', '## Без повелительного', '');
  for (const c of candidates) if (!Object.keys(c.imp).length) r.push(`- ${c.rank ?? '—'}. ${c.lemma}`);
  r.push('', '## Запрет: сов. вид → nie + повелительное пары', '');
  for (const c of candidates)
    if (c.aspect === 'pf') {
      const p = pairOf(c);
      r.push(`- ${c.lemma} → ${p ? `${p}: nie ${show(byLemma.get(p)!.imp['2sg'])}, nie ${show(byLemma.get(p)!.imp['2pl'])}` : `— (${c.pair ? `пара ${c.pair} не взята` : 'пары нет'})`}`);
    }
  r.push('', '## Пропущены', '');
  for (const c of skipped) r.push(`- ${c.lemma} (${c.freqRank ? `частота #${c.freqRank}` : 'ручной список'}): ${c.skip}`);
  r.push('', '## Список', '', '| # | лемма | перевод | вид | 3 мн. наст. | ty (повел.) | my (повел.) | ja ж. (усл.) | my м.-л. (усл.) | частота |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const c of candidates)
    r.push(
      `| ${c.rank ?? '—'} | ${c.lemma} | ${c.translation ?? '?'} | ${c.aspect} | ${show(c.pres['3pl'])} | ${show(c.imp['2sg'])} | ${show(c.imp['1pl'])} | ${show(c.cond['1sg:f'])} | ${show(c.cond['1pl:m-pers'])} | ${c.freqRank ? `#${c.freqRank}` : 'ручной'} |`,
    );
  writeFileSync(join(OUT, 'verbs-report.md'), r.join('\n') + '\n');
  console.log(`готово: ${join(OUT, 'verbs-report.md')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((e) => { console.error(e); process.exit(1); });
