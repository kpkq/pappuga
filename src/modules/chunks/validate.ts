import { normalize } from './check';
import { CHUNK_TYPES, DISTRACTOR_KINDS, LEVELS, type Chunk, type Topic, type TopicGroup } from './types';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);
const strList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

/** Больше — уже тяжело набирать (SPEC §12.2). */
export const MAX_WORDS = 4;
const wordCount = (s: string) => s.trim().split(/\s+/).length;

export function validateTopics(topics: Topic[], groups: TopicGroup[] = []): ValidationResult {
  const errors: string[] = [];
  const groupIds = new Set<string>();
  groups.forEach((g, i) => {
    const at = `groups[${i}] (${g?.id ?? '?'})`;
    if (!isStr(g.id)) errors.push(`${at}: нет id`);
    else if (groupIds.has(g.id)) errors.push(`${at}: повтор id`);
    else groupIds.add(g.id);
    if (!isStr(g.title)) errors.push(`${at}: нет title`);
    else if (g.id && !topics.some((t) => t.group === g.id)) errors.push(`${at}: в группе нет ни одной темы`);
  });
  const seen = new Set<string>();
  topics.forEach((t, i) => {
    const at = `topics[${i}] (${t?.id ?? '?'})`;
    if (!isStr(t.id)) errors.push(`${at}: нет id`);
    else if (seen.has(t.id)) errors.push(`${at}: повтор id`);
    else seen.add(t.id);
    if (!isStr(t.title)) errors.push(`${at}: нет title`);
    if (typeof t.order !== 'number') errors.push(`${at}: order должен быть числом`);
    if (t.group !== undefined && !groupIds.has(t.group)) errors.push(`${at}: неизвестная группа «${t.group}»`);
  });
  return { errors, warnings: [] };
}

/** ruleIds — id правил модуля «Падежи» (для поля rules). */
export function validateChunks(chunks: Chunk[], topics: Topic[], ruleIds: Set<string>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const topicIds = new Set(topics.map((t) => t.id));
  const seen = new Set<string>();

  chunks.forEach((c, i) => {
    const at = `chunk ${c?.id ?? `#${i}`}`;
    const err = (m: string) => errors.push(`${at}: ${m}`);

    if (!isStr(c.id)) err('нет id');
    else if (seen.has(c.id)) err('повтор id');
    else seen.add(c.id);
    if (!topicIds.has(c.topic)) err(`неизвестная тема «${c.topic}»`);
    if (!isStr(c.pl)) err('нет pl');
    if (!isStr(c.ru)) err('нет ru');
    if (!oneOf(CHUNK_TYPES, c.type)) err(`неизвестный type «${c.type}»`);
    if (!oneOf(LEVELS, c.level)) err(`неизвестный level «${c.level}»`);
    if (c.accept !== undefined && !strList(c.accept)) err('accept — массив строк');
    if (c.variants !== undefined) {
      if (!Array.isArray(c.variants) || !c.variants.length) err('variants — непустой массив');
      else {
        const pls = new Set([c.pl, ...(c.accept ?? [])].filter(isStr).map(normalize));
        c.variants.forEach((v, j) => {
          const vat = `вариант ${j + 1}`;
          if (!isStr(v?.pl)) return err(`${vat}: нет pl`);
          if (!isStr(v.ru)) err(`${vat}: нет ru`);
          else if (v.ru.trim() === c.ru?.trim()) err(`${vat}: перевод совпадает с основным`);
          if (v.accept !== undefined && !strList(v.accept)) err(`${vat}: accept — массив строк`);
          const n = normalize(v.pl);
          if (pls.has(n)) err(`${vat}: повтор основной фразы или другого варианта`);
          pls.add(n);
        });
      }
    }
    if (typeof c.verified !== 'boolean') err('нет verified');
    else if (!c.verified) warnings.push(`${at}: не проверен`);
    for (const k of ['pattern', 'l1Trap', 'note'] as const)
      if (c[k] !== undefined && !isStr(c[k])) err(`${k} — непустая строка`);

    if (c.rules !== undefined) {
      if (!strList(c.rules)) err('rules — массив строк');
      else for (const r of c.rules) if (!ruleIds.has(r)) err(`неизвестное правило «${r}»`);
    }

    if (!Array.isArray(c.examples) || c.examples.length === 0) err('нужен хотя бы один пример');
    else {
      if (c.examples.length < 2) warnings.push(`${at}: меньше 2 примеров`);
      c.examples.forEach((ex, j) => {
        const eat = `пример ${j + 1}`;
        if (!isStr(ex.text)) err(`${eat}: нет text`);
        else if ((ex.text.match(/\{0\}/g) ?? []).length !== 1) err(`${eat}: в text должен быть ровно один {0}`);
        if (!isStr(ex.answer)) err(`${eat}: нет answer`);
        if (ex.accept !== undefined && !strList(ex.accept)) err(`${eat}: accept — массив строк`);
        if (!isStr(ex.ru)) err(`${eat}: нет ru`);
      });
    }

    if (!Array.isArray(c.distractors) || c.distractors.length !== 3) err('нужно ровно 3 дистрактора');
    else if (isStr(c.pl)) {
      const correct = new Set([c.pl, ...(c.accept ?? [])].map(normalize));
      const forms = new Set<string>();
      c.distractors.forEach((d, j) => {
        const dat = `дистрактор ${j + 1}`;
        if (!isStr(d.text)) return err(`${dat}: нет text`);
        if (!oneOf(DISTRACTOR_KINDS, d.kind)) err(`${dat}: неизвестный kind «${d.kind}»`);
        const n = normalize(d.text);
        if (correct.has(n)) err(`${dat}: совпадает с верным вариантом`);
        if (forms.has(n)) err(`${dat}: повтор`);
        forms.add(n);
      });
    }

    // основной ответ, который пользователь пишет сам, — не длиннее MAX_WORDS слов (SPEC §12.2);
    // accept — необязательные альтернативы, на них лимит не распространяется
    const typed: [string, unknown][] = [
      ['pl', c.pl],
      ...(Array.isArray(c.variants) ? c.variants : []).map((v, j): [string, unknown] => [`вариант ${j + 1}`, v?.pl]),
      ...(Array.isArray(c.examples) ? c.examples : []).map((ex, j): [string, unknown] => [`пример ${j + 1}`, ex?.answer]),
    ];
    for (const [where, s] of typed)
      if (isStr(s) && wordCount(s) > MAX_WORDS) err(`${where}: «${s}» длиннее ${MAX_WORDS} слов`);
  });
  return { errors, warnings };
}

/** Отчёт: число чанков по темам, типам и уровням. */
export function chunksReport(chunks: Chunk[], topics: Topic[]): string {
  const count = <K extends string>(key: (c: Chunk) => K) => {
    const m = new Map<K, number>();
    for (const c of chunks) m.set(key(c), (m.get(key(c)) ?? 0) + 1);
    return [...m].map(([k, n]) => `${k} ${n}`).join(', ');
  };
  const byTopic = topics.map((t) => `${t.title}: ${chunks.filter((c) => c.topic === t.id).length}`).join(', ');
  return [
    `Чанков: ${chunks.length} (тем: ${topics.length})`,
    `  по темам: ${byTopic}`,
    `  по типам: ${count((c) => c.type)}`,
    `  по уровням: ${count((c) => c.level)}`,
  ].join('\n');
}
