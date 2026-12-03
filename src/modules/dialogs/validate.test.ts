import { describe, expect, it } from 'vitest';
import rulesJson from '../cases/data/rules.json';
import type { Rule } from '../cases/types';
import { chunksById, groups, topics } from '../chunks/data';
import { dialogs, themes } from './data';
import { mainThemes } from './themes';
import type { Dialog, DialogLine } from './types';
import { validateDialogs } from './validate';

const ruleIds = new Set((rulesJson as Rule[]).map((r) => r.id));
const chunkIds = new Set(chunksById.keys());

const gap = (text: string, ...traps: string[]): DialogLine => ({
  who: 'B',
  text,
  ru: 'перевод',
  // последние две ловушки — смысловые (sense)
  gap: {
    task: 'задание',
    traps: traps.map((t, i) => ({
      text: t,
      kind: 'case',
      why: 'потому что',
      ...(i >= traps.length - 2 ? { sense: true as const } : {}),
    })),
  },
});
const line = (who: 'A' | 'B', text: string): DialogLine => ({ who, text, ru: 'перевод' });

const good = (): Dialog => ({
  id: 't-01',
  theme: 'clothing',
  title: 'Тест',
  level: 'A2',
  roles: { A: { name: 'Ekspedientka' }, B: { name: 'Ty', user: true } },
  lines: [
    line('A', 'Dzień dobry, w czym mogę pomóc?'),
    gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam marynarki.', 'Szczekam kurtki.'),
    line('A', 'Jaki rozmiar?'),
    gap('Emkę.', 'Emka.', 'Emce.', 'Emką.', 'Mamkę.', 'Emkę wymiar.'),
    line('A', 'Proszę bardzo.'),
    gap('Dziękuję.', 'Dziękuje.', 'Dzięki ci.', 'Proszę.', 'Na zdrowie.', 'Wielkie dziękuję.'),
  ],
});

const errorsOf = (d: Dialog) => validateDialogs([d], themes, ruleIds, chunkIds).errors;

describe('mainThemes', () => {
  it('uses groups and ungrouped topics', () => {
    const ids = mainThemes(topics, groups).map((t) => t.id);
    expect(ids).toContain('clothing');
    expect(ids).not.toContain('dressing');
  });
});

describe('validateDialogs', () => {
  it('accepts the bundled data', () => expect(validateDialogs(dialogs, themes, ruleIds, chunkIds).errors).toEqual([]));
  it('accepts a good dialog', () => expect(errorsOf(good())).toEqual([]));
  it('rejects a subtopic as theme', () => expect(errorsOf({ ...good(), theme: 'dressing' }).join()).toMatch(/главная тема/));
  it('needs exactly one user role', () => {
    expect(errorsOf({ ...good(), roles: { A: { name: 'X' }, B: { name: 'Y' } } }).join()).toMatch(/ровно у одной/);
  });
  it('checks gap count and position', () => {
    const d = good();
    // реплика пользователя без пропуска
    expect(errorsOf({ ...d, lines: d.lines.slice(0, 5).concat(line('B', 'b')) }).join()).toMatch(/реплика 6: реплика пользователя/);
    // меньше трёх реплик пользователя
    expect(errorsOf({ ...d, lines: d.lines.slice(0, 4).concat(line('A', 'a'), line('A', 'b')) }).join()).toMatch(/реплик пользователя 2/);
    // у собеседника больше двух пропусков
    const partner = (t: string): DialogLine => ({ ...gap(t, 'x', 'y', 'z', 'u', 'w'), who: 'A' });
    const many = { ...d, lines: [d.lines[0], partner('Jeden.'), ...d.lines.slice(1), partner('Dwa.'), partner('Trzy.')] };
    expect(errorsOf(many).join()).toMatch(/у собеседника 3/);
    const first = { ...d, lines: [gap('Dzień dobry.', 'a', 'b', 'c', 'd', 'e'), ...d.lines.slice(1)] };
    expect(errorsOf(first).join()).toMatch(/первая реплика/);
  });
  it('checks traps: count, duplicates, kind, rules', () => {
    const d = good();
    const withGap = (g: DialogLine) => ({ ...d, lines: [d.lines[0], g, ...d.lines.slice(2)] });
    expect(errorsOf(withGap(gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.'))).join()).toMatch(/ровно 5/);
    const noSense = gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam kurtek.', 'Szukam kurtką.');
    noSense.gap!.traps.forEach((t) => delete t.sense);
    expect(errorsOf(withGap(noSense)).join()).toMatch(/смысловых ловушек \(sense\) 0/);
    expect(errorsOf(withGap(gap('Szukam kurtki.', 'szukam kurtki!', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam marynarki.', 'Szczekam kurtki.'))).join()).toMatch(/совпадает/);
    const bad = gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam marynarki.', 'Szczekam kurtki.');
    bad.gap!.traps[0] = { ...bad.gap!.traps[0], kind: 'nope' as never, rules: ['no_such_rule'] };
    const msg = errorsOf(withGap(bad)).join();
    expect(msg).toMatch(/kind/);
    expect(msg).toMatch(/no_such_rule/);
  });
  it('needs a task and checks accept against traps', () => {
    const d = good();
    const g = gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam marynarki.', 'Szczekam kurtki.');
    g.gap!.task = '';
    expect(errorsOf({ ...d, lines: [d.lines[0], g, ...d.lines.slice(2)] }).join()).toMatch(/task/);
    const a = gap('Szukam kurtki.', 'Szukam kurtkę.', 'Szukam kurtka.', 'Szukam kurtce.', 'Szukam marynarki.', 'Szczekam kurtki.');
    a.gap!.accept = ['Szukam kurtkę.'];
    expect(errorsOf({ ...d, lines: [d.lines[0], a, ...d.lines.slice(2)] }).join()).toMatch(/accept/);
  });
  it('checks chunk links', () => {
    const d = good();
    d.lines[0] = { ...d.lines[0], chunks: ['no-such-chunk'] };
    expect(errorsOf(d).join()).toMatch(/неизвестный чанк/);
  });
});
