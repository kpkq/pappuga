import {
  ADJ_COLUMNS,
  adjColumn,
  adjForms,
  CASES,
  FORM_VARIANTS,
  GENDERS,
  NUMBERS,
  POS_LIST,
  TRIGGER_TYPES,
  type Adjective,
  type Case,
  type Guide,
  type Lexeme,
  type Pronoun,
  type Reference,
  type Rule,
  type Sentence,
  type Slot,
} from './types';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const oneOf = <T extends readonly string[]>(list: T, v: unknown): v is T[number] =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

export function validateRules(rules: Rule[]): ValidationResult {
  const errors: string[] = [];
  const seen = new Set<string>();
  rules.forEach((r, i) => {
    const at = `rules[${i}] (${r?.id ?? '?'})`;
    if (!isStr(r.id)) errors.push(`${at}: нет id`);
    else if (seen.has(r.id)) errors.push(`${at}: дубликат id`);
    else seen.add(r.id);
    if (!Array.isArray(r.cases) || r.cases.length === 0 || !r.cases.every((c) => oneOf(CASES, c)))
      errors.push(`${at}: некорректное поле cases`);
    if (!isStr(r.title)) errors.push(`${at}: нет title`);
    if (!isStr(r.explanation)) errors.push(`${at}: нет explanation`);
    if (!Array.isArray(r.examples) || r.examples.length === 0) errors.push(`${at}: нет examples`);
  });
  return { errors, warnings: [] };
}

function validateSlot(slot: Slot, at: string, rules: Map<string, Rule>, errors: string[], adjs?: Map<string, Adjective>) {
  if (!isStr(slot.answer)) errors.push(`${at}: нет answer`);
  if (!isStr(slot.lemma)) errors.push(`${at}: нет lemma`);
  if (!oneOf(CASES, slot.case)) errors.push(`${at}: некорректный case "${slot.case}"`);
  if (!oneOf(NUMBERS, slot.number)) errors.push(`${at}: некорректный number "${slot.number}"`);
  if (!oneOf(GENDERS, slot.gender)) errors.push(`${at}: некорректный gender "${slot.gender}"`);
  if (!oneOf(POS_LIST, slot.pos)) errors.push(`${at}: некорректный pos "${slot.pos}"`);
  if (!slot.trigger || !oneOf(TRIGGER_TYPES, slot.trigger.type))
    errors.push(`${at}: некорректный trigger.type`);
  else if (slot.trigger.type !== 'none' && !isStr(slot.trigger.word))
    errors.push(`${at}: нет trigger.word`);
  if (typeof slot.exception !== 'boolean') errors.push(`${at}: exception должен быть boolean`);
  if (slot.exception && !isStr(slot.exceptionNote))
    errors.push(`${at}: exception=true, но нет exceptionNote`);

  const rule = rules.get(slot.rule);
  if (!rule) errors.push(`${at}: неизвестное правило "${slot.rule}"`);
  else if (!rule.cases.includes(slot.case))
    errors.push(`${at}: падеж ${slot.case} не входит в правило ${rule.id} (${rule.cases.join(', ')})`);

  const ds = slot.distractors;
  if (!Array.isArray(ds) || ds.length !== 3) {
    errors.push(`${at}: нужно ровно 3 дистрактора`);
    return;
  }
  const forms = new Set<string>();
  const answer = slot.answer?.toLowerCase();
  if (slot.variants !== undefined) {
    if (!Array.isArray(slot.variants) || slot.variants.length === 0 || !slot.variants.every(isStr))
      errors.push(`${at}: variants — непустой список форм`);
    else
      for (const v of slot.variants) {
        if (v.toLowerCase() === answer) errors.push(`${at}: вариант «${v}» совпадает с ответом`);
        if (ds.some((d) => isStr(d.form) && d.form.toLowerCase() === v.toLowerCase()))
          errors.push(`${at}: «${v}» — и верный вариант, и дистрактор`);
      }
  }
  ds.forEach((d, j) => {
    const dat = `${at}.distractors[${j}]`;
    if (!isStr(d.form)) return errors.push(`${dat}: нет form`);
    const f = d.form.toLowerCase();
    if (f === answer) errors.push(`${dat}: совпадает с ответом "${d.form}"`);
    if (forms.has(f)) errors.push(`${dat}: повтор формы "${d.form}"`);
    forms.add(f);
    if (!oneOf(CASES, d.case)) errors.push(`${dat}: некорректный case`);
    if (!oneOf(NUMBERS, d.number)) errors.push(`${dat}: некорректный number`);
    if (d.variant !== undefined && !oneOf(FORM_VARIANTS, d.variant))
      errors.push(`${dat}: некорректный variant "${d.variant}"`);
    if (d.gender !== undefined) {
      if (slot.pos === 'noun') errors.push(`${dat}: gender у дистрактора не бывает у существительного`);
      else if (!oneOf(GENDERS, d.gender)) errors.push(`${dat}: некорректный gender "${d.gender}"`);
    }
    // прилагательное — другой столбец таблицы; местоимение и числительное (ci / te, dwaj / dwa / dwie) — другой род
    const otherColumn =
      slot.pos !== 'noun' &&
      oneOf(GENDERS, d.gender) &&
      oneOf(GENDERS, slot.gender) &&
      oneOf(NUMBERS, d.number) &&
      (slot.pos === 'adj' ? adjColumn(d.gender, d.number) !== adjColumn(slot.gender, slot.number) : d.gender !== slot.gender);
    if (d.case === slot.case && d.number === slot.number && !d.variant && !otherColumn)
      errors.push(`${dat}: тот же падеж и число, что у ответа (укажи variant, а если это не существительное — другой gender)`);
  });

  if (slot.pos === 'adj' && adjs) validateAdjSlot(slot, at, adjs, errors);
}

/** Слот-прилагательное: ответ и дистракторы — формы из adjectives.json (Викисловарь), в своих клетках. */
function validateAdjSlot(slot: Slot, at: string, adjs: Map<string, Adjective>, errors: string[]) {
  const adj = adjs.get(slot.lemma);
  if (!adj) return errors.push(`${at}: прилагательного «${slot.lemma}» нет в adjectives.json`);
  if (!oneOf(GENDERS, slot.gender) || !oneOf(NUMBERS, slot.number) || !oneOf(CASES, slot.case)) return;
  const want = adjForms(adj, slot.gender, slot.number, slot.case);
  if (!want.includes(slot.answer))
    errors.push(`${at}: «${slot.answer}» — не та форма «${slot.lemma}», по словарю: ${want.join(' / ')}`);
  (slot.distractors ?? []).forEach((d, j) => {
    const g = d.gender ?? slot.gender;
    if (!oneOf(GENDERS, g) || !oneOf(NUMBERS, d.number) || !oneOf(CASES, d.case)) return;
    const forms = adjForms(adj, g, d.number, d.case);
    if (!forms.includes(d.form))
      errors.push(`${at}.distractors[${j}]: «${d.form}» не ${d.case} ${d.number} ${g} у «${slot.lemma}» (по словарю: ${forms.join(' / ')})`);
  });
}

/** Связка прилагательное → существительное в одном предложении. */
function validateAgreement(s: Sentence, at: string, errors: string[]) {
  s.slots.forEach((slot, k) => {
    const sat = `${at}.slots[${k}]`;
    if (slot.pos !== 'adj') {
      if (slot.agreesWith !== undefined) errors.push(`${sat}: agreesWith бывает только у прилагательного`);
      return;
    }
    const n = slot.agreesWith;
    // coś nowego, nic ciekawego — прилагательное без существительного
    if (n === undefined && slot.trigger?.type === 'construction' && s.slots.length === 1) return;
    if (n === undefined || !Number.isInteger(n) || n === k || !s.slots[n])
      return errors.push(`${sat}: agreesWith должен указывать на слот существительного`);
    const noun = s.slots[n];
    if (noun.pos !== 'noun') errors.push(`${sat}: agreesWith указывает на слот ${n}, а он не существительное`);
    for (const f of ['case', 'number', 'gender', 'rule'] as const)
      if (noun[f] !== slot[f]) errors.push(`${sat}: ${f} «${slot[f]}» не совпадает с существительным «${noun[f]}»`);
  });
}

/** adjectives — для проверки слотов-прилагательных по словарю (без него проверяется только связка). */
export function validateSentences(sentences: Sentence[], rules: Rule[], adjectives?: Adjective[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ruleMap = new Map(rules.map((r) => [r.id, r]));
  const adjMap = adjectives && new Map(adjectives.map((a) => [a.lemma, a]));
  const ids = new Set<string>();

  sentences.forEach((s, i) => {
    const at = `sentence ${s?.id ?? `#${i}`}`;
    if (!isStr(s.id)) errors.push(`${at}: нет id`);
    else if (ids.has(s.id)) errors.push(`${at}: дубликат id`);
    else ids.add(s.id);
    if (!isStr(s.text)) errors.push(`${at}: нет text`);
    if (!isStr(s.translation)) errors.push(`${at}: нет translation`);
    if (s.source !== 'llm' && s.source !== 'manual') errors.push(`${at}: некорректный source`);
    if (!Array.isArray(s.slots) || s.slots.length === 0) {
      errors.push(`${at}: нет слотов`);
      return;
    }

    const placeholders = [...(s.text ?? '').matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
    const sorted = [...placeholders].sort((a, b) => a - b);
    const expected = s.slots.map((_, k) => k);
    if (sorted.join(',') !== expected.join(','))
      errors.push(`${at}: плейсхолдеры {${sorted.join('},{')}} не соответствуют ${s.slots.length} слотам`);

    s.slots.forEach((slot, k) => validateSlot(slot, `${at}.slots[${k}]`, ruleMap, errors, adjMap));
    validateAgreement(s, at, errors);
  });

  return { errors, warnings };
}

const formList = (v: unknown): string[] | null =>
  typeof v === 'string' ? [v] : Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;

export function validateLexemes(lexemes: Lexeme[]): ValidationResult {
  const errors: string[] = [];
  const seen = new Set<string>();
  const ranks = new Map<number, string>();
  lexemes.forEach((lx, i) => {
    const at = `lexeme ${lx?.lemma ?? `#${i}`}`;
    if (!isStr(lx.lemma)) errors.push(`${at}: нет lemma`);
    else if (seen.has(lx.lemma)) errors.push(`${at}: дубликат`);
    else seen.add(lx.lemma);
    if (!isStr(lx.translation)) errors.push(`${at}: нет translation`);
    if (!oneOf(POS_LIST, lx.pos)) errors.push(`${at}: некорректный pos`);
    if (!oneOf(GENDERS, lx.gender)) errors.push(`${at}: некорректный gender`);
    if (typeof lx.exception !== 'boolean') errors.push(`${at}: exception должен быть boolean`);
    if (lx.exception && !isStr(lx.exceptionNote)) errors.push(`${at}: exception=true, но нет exceptionNote`);
    if (lx.rank !== undefined) {
      if (!Number.isInteger(lx.rank) || lx.rank < 1) errors.push(`${at}: rank должен быть целым ≥ 1`);
      else if (ranks.has(lx.rank)) errors.push(`${at}: rank ${lx.rank} уже у «${ranks.get(lx.rank)}»`);
      else ranks.set(lx.rank, lx.lemma);
    }
    // ед. ч. обязательно; мн. ч. — либо целиком, либо нет (слово без мн. ч.)
    for (const n of NUMBERS) {
      if (n === 'pl' && lx.forms?.pl === undefined) continue;
      for (const c of CASES) {
        const forms = formList(lx.forms?.[n]?.[c]);
        if (!forms || forms.length === 0 || !forms.every(isStr)) errors.push(`${at}: нет формы ${n}/${c}`);
      }
    }
  });
  return { errors, warnings: [] };
}

/** adjectives.json: таблица из Викисловаря целиком, леммы и rank уникальны, И. ед. м. р. = лемма. */
export function validateAdjectives(adjectives: Adjective[]): ValidationResult {
  const errors: string[] = [];
  const seen = new Set<string>();
  const ranks = new Map<number, string>();
  adjectives.forEach((a, i) => {
    const at = `adjective ${a?.lemma ?? `#${i}`}`;
    if (!isStr(a.lemma)) errors.push(`${at}: нет lemma`);
    else if (seen.has(a.lemma)) errors.push(`${at}: дубликат`);
    else seen.add(a.lemma);
    if (!isStr(a.translation)) errors.push(`${at}: нет translation`);
    if (a.rank !== undefined) {
      if (!Number.isInteger(a.rank) || a.rank < 1) errors.push(`${at}: rank должен быть целым ≥ 1`);
      else if (ranks.has(a.rank)) errors.push(`${at}: rank ${a.rank} уже у «${ranks.get(a.rank)}»`);
      else ranks.set(a.rank, a.lemma);
    }
    for (const col of ADJ_COLUMNS)
      for (const c of CASES) {
        const forms = formList(a.forms?.[col]?.[c]);
        if (!forms || forms.length === 0 || !forms.every(isStr)) errors.push(`${at}: нет формы ${col}/${c}`);
      }
    const m = formList(a.forms?.['sg:m-anim']?.M);
    if (m && isStr(a.lemma) && !m.includes(a.lemma)) errors.push(`${at}: И. ед. м. р. «${m.join(' / ')}» ≠ лемма`);
  });
  return { errors, warnings: [] };
}

export function validatePronouns(pronouns: Pronoun[]): ValidationResult {
  const errors: string[] = [];
  pronouns.forEach((p, i) => {
    const at = `pronoun ${p?.lemma ?? `#${i}`}`;
    if (!isStr(p.lemma)) errors.push(`${at}: нет lemma`);
    if (!isStr(p.translation)) errors.push(`${at}: нет translation`);
    // у возвратного się нет числа и Mianownika
    if (!p.reflexive && !oneOf(NUMBERS, p.number)) errors.push(`${at}: некорректный number`);
    if (p.gender !== undefined && !oneOf(GENDERS, p.gender)) errors.push(`${at}: некорректный gender`);
    for (const [fc, f] of Object.entries(p.frames ?? {}))
      for (const fr of [f?.plain, f?.prep])
        if (fr !== undefined && !fr.includes('___')) errors.push(`${at}: в шаблоне ${fc} нет «___»`);
    for (const c of CASES) {
      if (c === 'W' || (c === 'M' && p.reflexive)) continue;
      const cell = p.forms?.[c];
      if (!cell) {
        errors.push(`${at}: нет падежа ${c}`);
        continue;
      }
      const all = [...(cell.plain ?? []), ...(cell.short ?? []), ...(cell.prep ?? [])];
      if (all.length === 0 || !all.every(isStr)) errors.push(`${at}: пустой падеж ${c}`);
      if (c === 'M' && !cell.plain?.length) errors.push(`${at}: нет Mianownika`);
      if (c !== 'M' && !cell.prep?.length) errors.push(`${at}: нет формы после предлога в ${c}`);
      if (c === 'Ms' && (cell.plain?.length || cell.short?.length))
        errors.push(`${at}: Miejscownik бывает только после предлога`);
    }
  });
  return { errors, warnings: [] };
}

export function validateReference(ref: Reference): ValidationResult {
  const errors: string[] = [];
  for (const c of CASES) {
    const rc = ref.cases?.[c];
    const at = `reference ${c}`;
    if (!rc) {
      errors.push(`${at}: нет падежа`);
      continue;
    }
    if (!isStr(rc.ru) || !isStr(rc.questions) || !isStr(rc.usage)) errors.push(`${at}: нет ru / questions / usage`);
    if (!Array.isArray(rc.prepositions) || !Array.isArray(rc.verbs)) errors.push(`${at}: нет списков предлогов / глаголов`);
    for (const g of GENDERS)
      for (const n of NUMBERS) {
        const cell = rc.endings?.[g]?.[n];
        if (!Array.isArray(cell) || cell.length === 0) errors.push(`${at}: нет окончаний ${g}/${n}`);
        else
          cell.forEach((e, i) => {
            if (!isStr(e.e) || !Array.isArray(e.ex) || e.ex.length === 0 || !e.ex.every(isStr))
              errors.push(`${at}: ${g}/${n}[${i}] — нет окончания или примеров`);
          });
      }
    if (!Array.isArray(rc.examples) || rc.examples.length === 0) errors.push(`${at}: нет примеров`);
    const s = ref.summary?.[c];
    if (!s || ![s.m, s.f, s.n, s.pl].every(isStr)) errors.push(`${at}: нет строки в сводной таблице`);
  }
  if (!Array.isArray(ref.pronounNotes)) errors.push('reference: нет pronounNotes');
  return { errors, warnings: [] };
}

/** Гайд «Как выбрать падеж»: все падежи по порядку, ссылки на правила совпадают с падежом. */
export function validateGuide(guide: Guide, rules: Rule[]): ValidationResult {
  const errors: string[] = [];
  const byId = new Map(rules.map((r) => [r.id, r]));
  const isCase = (c: unknown): c is Case => CASES.includes(c as Case);
  const checkRule = (at: string, rule: string | undefined, c: Case) => {
    if (rule === undefined) return;
    const r = byId.get(rule);
    if (!r) errors.push(`${at}: нет правила ${rule}`);
    else if (!r.cases.includes(c)) errors.push(`${at}: правило ${rule} не про падеж ${c}`);
  };

  if (!Array.isArray(guide.steps) || guide.steps.length === 0) errors.push('guide: нет шагов');
  else
    guide.steps.forEach((st, i) => {
      if (!isStr(st.question) || !isStr(st.answer)) errors.push(`guide step ${i}: нет вопроса / ответа`);
      if (!Array.isArray(st.cases) || st.cases.length === 0 || !st.cases.every(isCase))
        errors.push(`guide step ${i}: неверные падежи`);
    });

  (guide.prepositions ?? []).forEach((p, i) => {
    const at = `guide prep ${p.prep ?? i}`;
    if (!isStr(p.prep)) errors.push(`${at}: нет предлога`);
    if (!Array.isArray(p.uses) || p.uses.length < 2) errors.push(`${at}: нужно хотя бы 2 значения`);
    else
      p.uses.forEach((u, j) => {
        if (!isCase(u.case)) errors.push(`${at}[${j}]: неверный падеж ${u.case}`);
        else checkRule(`${at}[${j}]`, u.rule, u.case);
        if (!isStr(u.meaning) || !isStr(u.example)) errors.push(`${at}[${j}]: нет значения / примера`);
      });
  });
  (guide.fixedPrepositions ?? []).forEach((f, i) => {
    if (!isCase(f.case)) errors.push(`guide fixed ${i}: неверный падеж ${f.case}`);
    if (!Array.isArray(f.preps) || f.preps.length === 0 || !f.preps.every(isStr))
      errors.push(`guide fixed ${f.case ?? i}: нет предлогов`);
  });

  const order = (guide.cases ?? []).map((gc) => gc.case);
  if (order.join() !== CASES.join()) errors.push(`guide: падежи должны идти по одному разу: ${CASES.join(', ')}`);
  const ids = new Set<string>();
  const triggerOwner = new Map<string, string>();
  for (const gc of guide.cases ?? []) {
    const at = `guide ${gc.case}`;
    if (!isStr(gc.summary)) errors.push(`${at}: нет summary`);
    if (!Array.isArray(gc.items) || gc.items.length === 0) {
      errors.push(`${at}: нет ситуаций`);
      continue;
    }
    for (const it of gc.items) {
      const iat = `${at} ${it.id}`;
      if (!isStr(it.id)) errors.push(`${at}: ситуация без id`);
      else if (ids.has(it.id)) errors.push(`${iat}: повтор id`);
      ids.add(it.id);
      if (!isStr(it.signal) || !isStr(it.explanation)) errors.push(`${iat}: нет сигнала / объяснения`);
      if (!Array.isArray(it.examples) || it.examples.length === 0 || !it.examples.every((e) => isStr(e.pl) && isStr(e.ru)))
        errors.push(`${iat}: нет примеров с переводом`);
      if (isCase(gc.case)) checkRule(iat, it.rule, gc.case);
      if (it.triggers !== undefined) {
        if (!it.rule) errors.push(`${iat}: triggers без rule`);
        if (!Array.isArray(it.triggers) || it.triggers.length === 0 || !it.triggers.every(isStr))
          errors.push(`${iat}: triggers — непустой список слов`);
        else
          for (const w of it.triggers) {
            const key = `${gc.case}|${it.rule}|${w.toLowerCase()}`;
            if (triggerOwner.has(key)) errors.push(`${iat}: триггер «${w}» уже у ${triggerOwner.get(key)}`);
            else triggerOwner.set(key, it.id);
          }
      }
    }
  }
  return { errors, warnings: [] };
}

/** Пороги разнообразия внутри правила (SPEC §9). */
export const DIVERSITY = { maxLemmaPerRule: 2, maxTriggerShare: 1 / 3, fairShareFactor: 1.5, minSentences: 6 };

/**
 * Предупреждения о разнообразии (не ошибки): лемма-ответ чаще 2 раз в правиле;
 * один триггер больше чем в трети предложений правила. Если вариантов триггера мало (k = 2–4),
 * порог — 1,5 «равной доли» (1,5/k): w / na или «to jest / to są» поровну — это норма.
 * Прилагательные не считаются (их лемма повторяется естественно), местоименные правила — тоже.
 */
export function diversityWarnings(sentences: Sentence[]): string[] {
  const byRule = new Map<string, Sentence[]>();
  for (const s of sentences) {
    const rule = s.slots[0]?.rule;
    if (rule) byRule.set(rule, [...(byRule.get(rule) ?? []), s]);
  }
  const warnings: string[] = [];
  for (const [rule, list] of [...byRule.entries()].sort()) {
    if (!rule.startsWith('pron_')) {
      const lemmas = new Map<string, number>();
      for (const s of list) {
        // местоимения и числительные — закрытый список слов, повтор неизбежен
        const seen = new Set(s.slots.filter((sl) => sl.pos === 'noun').map((sl) => sl.lemma));
        for (const l of seen) lemmas.set(l, (lemmas.get(l) ?? 0) + 1);
      }
      for (const [l, n] of lemmas)
        if (n > DIVERSITY.maxLemmaPerRule) warnings.push(`${rule}: лемма «${l}» — в ${n} предложениях (больше ${DIVERSITY.maxLemmaPerRule})`);
    }
    if (list.length < DIVERSITY.minSentences) continue;
    const triggers = new Map<string, number>();
    for (const s of list) {
      const seen = new Set(s.slots.filter((sl) => sl.trigger.type !== 'none').map((sl) => sl.trigger.word));
      for (const t of seen) triggers.set(t, (triggers.get(t) ?? 0) + 1);
    }
    if (triggers.size < 2) continue;
    const share = Math.max(DIVERSITY.maxTriggerShare, DIVERSITY.fairShareFactor / triggers.size);
    for (const [t, n] of triggers)
      if (n > list.length * share)
        warnings.push(`${rule}: триггер «${t}» — ${n} из ${list.length} предложений (порог ${Math.floor(list.length * share)})`);
  }
  return warnings;
}

/** Текстовый отчёт о покрытии: по правилам, падежам, родам, числам, исключениям. */
export function coverageReport(sentences: Sentence[]): string {
  const count = (key: (sl: Slot) => string) => {
    const m = new Map<string, number>();
    for (const s of sentences) for (const sl of s.slots) m.set(key(sl), (m.get(key(sl)) ?? 0) + 1);
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  };
  const total = sentences.reduce((n, s) => n + s.slots.length, 0);
  return [
    `Предложений: ${sentences.length}, слотов: ${total}`,
    `Правила:    ${count((s) => s.rule)}`,
    `Падежи:     ${count((s) => s.case)}`,
    `Род:        ${count((s) => s.gender)}`,
    `Число:      ${count((s) => s.number)}`,
    `Часть речи: ${count((s) => s.pos)}`,
    `Исключения: ${count((s) => (s.exception ? 'да' : 'нет'))}`,
  ].join('\n');
}
