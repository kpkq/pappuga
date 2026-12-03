import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import guideJson from './data/guide.json';
import rulesJson from './data/rules.json';
import { guideItemFor, triggerKey } from './guideLink';
import type { Guide, Rule, Sentence } from './types';
import { validateGuide } from './validate';

const guide = guideJson as Guide;
const rules = rulesJson as Rule[];
const sentDir = join(import.meta.dirname, 'data', 'sentences');
const sentences: Sentence[] = readdirSync(sentDir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(sentDir, f), 'utf8')) as Sentence[]);

describe('guideItemFor', () => {
  it('убирает пояснение в скобках из триггера', () => {
    expect(triggerKey('z (откуда)')).toBe('z');
    expect(triggerKey('Do')).toBe('do');
  });

  it('у правила с одной ситуацией берёт её', () => {
    expect(guideItemFor(guide, 'neg_genitive', 'D', 'nie')?.id).toBe('d-negation');
  });

  it('у правила с несколькими ситуациями выбирает по триггеру', () => {
    expect(guideItemFor(guide, 'prep_gen', 'D', 'do')?.id).toBe('d-do');
    expect(guideItemFor(guide, 'prep_gen', 'D', 'z (откуда)')?.id).toBe('d-from');
    expect(guideItemFor(guide, 'prep_gen', 'D', 'podczas')?.id).toBe('d-time');
    expect(guideItemFor(guide, 'prep_acc', 'B', 'przez')?.id).toBe('b-przez');
    expect(guideItemFor(guide, 'prep_o_acc', 'B', 'o (prosić o)')?.id).toBe('b-o-verbs');
  });

  it('без совпадения — первая ситуация правила; нет ситуаций — undefined', () => {
    expect(guideItemFor(guide, 'prep_acc', 'B', 'nieznany')?.id).toBe('b-przez');
    expect(guideItemFor(guide, 'pron_after_prep', 'D', 'do')).toBeUndefined();
  });

  it('каждое правило тренажёра (кроме местоименных) находит ситуацию', () => {
    for (const r of rules.filter((x) => !x.id.startsWith('pron_')))
      for (const c of r.cases) expect(guideItemFor(guide, r.id, c, ''), `${r.id} ${c}`).toBeDefined();
  });

  it('триггеры из банка находят ситуацию явно, а не по умолчанию', () => {
    const missing = new Set<string>();
    for (const s of sentences)
      for (const sl of s.slots) {
        const items = guide.cases.find((gc) => gc.case === sl.case)?.items.filter((it) => it.rule === sl.rule) ?? [];
        if (items.length < 2 || sl.trigger.type === 'none') continue;
        const key = triggerKey(sl.trigger.word);
        if (!items.some((it) => it.triggers?.some((w) => w.toLowerCase() === key))) missing.add(`${sl.rule}: ${key}`);
      }
    expect([...missing]).toEqual([]);
  });

  it('валидатор ловит повтор триггера внутри правила', () => {
    const g: Guide = JSON.parse(JSON.stringify(guide));
    g.cases.find((gc) => gc.case === 'D')!.items.find((it) => it.id === 'd-time')!.triggers = ['do'];
    expect(validateGuide(g, rules).errors.join()).toMatch(/триггер «do» уже у d-do/);
  });
});
