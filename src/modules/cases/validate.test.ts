import { describe, expect, it } from 'vitest';
import guideJson from './data/guide.json';
import rulesJson from './data/rules.json';
import type { Guide, Rule, Sentence } from './types';
import { diversityWarnings, validateGuide, validateRules, validateSentences } from './validate';
import { slotTags } from './tags';

const rules = rulesJson as Rule[];

const good = (): Sentence => ({
  id: 't-1',
  text: 'Nie mam {0} w domu.',
  translation: 'У меня дома нет кота.',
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

  it('variants: ловит повтор ответа и совпадение с дистрактором', () => {
    const s = good();
    s.slots[0].variants = ['kocura'];
    expect(validateSentences([s], rules).errors).toEqual([]);
    s.slots[0].variants = ['kota'];
    expect(validateSentences([s], rules).errors.join()).toMatch(/совпадает с ответом/);
    s.slots[0].variants = ['kotem'];
    expect(validateSentences([s], rules).errors.join()).toMatch(/и верный вариант, и дистрактор/);
  });

  it('gender у дистрактора: у местоимения можно, у существительного нет', () => {
    const s = good();
    s.slots[0].distractors[0] = { form: 'koty', case: 'D', number: 'sg', gender: 'f' };
    s.slots[0].distractors[2] = { form: 'kocie', case: 'Ms', number: 'sg' };
    expect(validateSentences([s], rules).errors.join()).toMatch(/не бывает у существительного/);
    s.slots[0].pos = 'pron';
    expect(validateSentences([s], rules).errors).toEqual([]);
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

describe('diversityWarnings', () => {
  const make = (id: string, lemma: string, word: string): Sentence => {
    const s = good();
    s.id = id;
    s.slots[0].lemma = lemma;
    s.slots[0].trigger.word = word;
    return s;
  };

  it('предупреждает о лемме, повторённой больше 2 раз в правиле', () => {
    const list = ['a', 'b', 'c'].map((id) => make(id, 'kot', 'nie mam'));
    expect(diversityWarnings(list).join()).toMatch(/лемма «kot» — в 3/);
  });

  it('предупреждает о триггере больше чем в трети предложений (много вариантов)', () => {
    const words = ['nie mam', 'nie mam', 'nie mam', 'nie znam', 'nie lubię', 'nie widzę', 'nie piję', 'nie jem', 'nie kupię'];
    const list = words.map((w, i) => make(`s${i}`, `l${i}`, w));
    const w = diversityWarnings(list);
    expect(w).toHaveLength(0);
    list.push(make('s9', 'l9', 'nie mam'));
    expect(diversityWarnings(list).join()).toMatch(/триггер «nie mam» — 4 из 10/);
  });

  it('при двух вариантах триггера терпит перекос до 75%', () => {
    const words = ['w', 'w', 'w', 'w', 'na', 'na'];
    expect(diversityWarnings(words.map((w, i) => make(`s${i}`, `l${i}`, w)))).toEqual([]);
    const skewed = ['na', 'na', 'na', 'na', 'na', 'na', 'w'];
    expect(diversityWarnings(skewed.map((w, i) => make(`s${i}`, `l${i}`, w))).join()).toMatch(/«na» — 6 из 7/);
  });

  it('не ругается на правило с единственным триггером', () => {
    const list = [0, 1, 2, 3, 4, 5].map((i) => make(`s${i}`, `l${i}`, 'przy'));
    expect(diversityWarnings(list)).toEqual([]);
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

describe('validateGuide', () => {
  const guide = guideJson as Guide;
  const clone = (): Guide => JSON.parse(JSON.stringify(guide));

  it('гайд «Как выбрать падеж» корректен', () => {
    expect(validateGuide(guide, rules).errors).toEqual([]);
  });

  it('ловит правило не про тот падеж', () => {
    const g = clone();
    g.cases[0].items[0].rule = 'neg_genitive';
    expect(validateGuide(g, rules).errors.join()).toMatch(/не про падеж M/);
  });

  it('ловит несуществующее правило в таблице предлогов', () => {
    const g = clone();
    g.prepositions[0].uses[0].rule = 'no_such_rule';
    expect(validateGuide(g, rules).errors.join()).toMatch(/нет правила no_such_rule/);
  });

  it('ловит повтор id и пропущенный падеж', () => {
    const g = clone();
    g.cases[1].items[1].id = g.cases[1].items[0].id;
    g.cases.pop();
    const errors = validateGuide(g, rules).errors.join();
    expect(errors).toMatch(/повтор id/);
    expect(errors).toMatch(/по одному разу/);
  });
});
