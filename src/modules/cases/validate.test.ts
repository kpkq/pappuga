import { describe, expect, it } from 'vitest';
import rulesJson from './data/rules.json';
import type { Rule, Sentence } from './types';
import { validateRules, validateSentences } from './validate';
import { slotTags } from './tags';

const rules = rulesJson as Rule[];

const good = (): Sentence => ({
  id: 't-1',
  text: 'Nie mam {0} w domu.',
  translation: 'У меня дома нет кота.',
  verified: true,
  source: 'manual',
  slots: [
    {
      answer: 'kota',
      lemma: 'kot',
      case: 'D',
      number: 'sg',
      gender: 'm-anim',
      pos: 'noun',
      trigger: { type: 'negation', word: 'nie mam' },
      rule: 'neg_genitive',
      exception: false,
      distractors: [
        { form: 'kot', case: 'M', number: 'sg' },
        { form: 'kotem', case: 'N', number: 'sg' },
        { form: 'koty', case: 'M', number: 'pl' },
      ],
    },
  ],
});

describe('validateRules', () => {
  it('каталог правил корректен', () => {
    expect(validateRules(rules).errors).toEqual([]);
  });
});

describe('validateSentences', () => {
  it('принимает корректное предложение', () => {
    expect(validateSentences([good()], rules).errors).toEqual([]);
  });

  it('ловит дистрактор, совпадающий с ответом', () => {
    const s = good();
    s.slots[0].distractors[0].form = 'kota';
    expect(validateSentences([s], rules).errors.join()).toMatch(/совпадает с ответом/);
  });

  it('ловит несоответствие плейсхолдеров', () => {
    const s = good();
    s.text = 'Nie mam kota.';
    expect(validateSentences([s], rules).errors.join()).toMatch(/плейсхолдеры/);
  });

  it('ловит падеж, не подходящий к правилу', () => {
    const s = good();
    s.slots[0].case = 'B';
    expect(validateSentences([s], rules).errors.join()).toMatch(/не входит в правило/);
  });

  it('требует exceptionNote для исключений', () => {
    const s = good();
    s.slots[0].exception = true;
    expect(validateSentences([s], rules).errors.join()).toMatch(/exceptionNote/);
  });

  it('разрешает тот же падеж только с variant', () => {
    const s = good();
    s.slots[0].distractors[0] = { form: 'kotu', case: 'D', number: 'sg' };
    expect(validateSentences([s], rules).errors.join()).toMatch(/тот же падеж/);
    s.slots[0].distractors[0].variant = 'short';
    expect(validateSentences([s], rules).errors).toEqual([]);
  });

  it('ловит дубликаты id', () => {
    expect(validateSentences([good(), good()], rules).errors.join()).toMatch(/дубликат/);
  });
});

describe('slotTags', () => {
  it('строит теги и добавляет exception', () => {
    const slot = { ...good().slots[0], exception: true, exceptionNote: 'x' };
    const tags = slotTags(slot);
    expect(tags).toContain('case:D');
    expect(tags).toContain('rule:neg_genitive');
    expect(tags).toContain('trigger:negation');
    expect(tags).toContain('exception');
  });
});
