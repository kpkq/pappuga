import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { dialogs } from './data';
import {
  buildGapExercises,
  dialogStatus,
  dialogStatuses,
  gapLines,
  gradeGap,
  nextDialog,
} from './play';

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const d = dialogs.find((x) => x.id === 'clothing-01')!;

let ts = 0;
const att = (slot: number, correct: boolean, itemId = d.id): Attempt => ({
  id: `a${ts}`,
  ts: ++ts,
  module: 'dialogs',
  mode: 'choose-line',
  itemId,
  slot,
  correct,
  expected: '',
  given: '',
  tags: [],
  ms: 0,
});

describe('buildGapExercises', () => {
  it('one exercise per gap, 3 options, exactly one correct', () => {
    const exs = buildGapExercises(d, seeded());
    expect(exs.map((e) => e.lineIdx)).toEqual(gapLines(d));
    for (const e of exs) {
      expect(e.options).toHaveLength(3);
      expect(e.options.filter((o) => o.correct)).toHaveLength(1);
      expect(e.options.find((o) => o.correct)!.text).toBe(d.lines[e.lineIdx].text);
    }
  });
});

describe('gradeGap', () => {
  const [ex] = buildGapExercises(d, seeded());
  it('correct answer: no trap tags, no givenCategory', () => {
    const a = gradeGap(d, ex, ex.options.find((o) => o.correct)!);
    expect(a.correct).toBe(true);
    expect(a.givenCategory).toBeUndefined();
    expect(a.tags).toEqual(
      expect.arrayContaining(['module:dialogs', 'mode:choose-line', `dialog:${d.id}`, 'theme:clothing', 'gap-who:user']),
    );
    expect(a.tags.some((t) => t.startsWith('trap:'))).toBe(false);
  });
  it('wrong answer: trap kind in givenCategory and tags, rules as rel-rule', () => {
    const wrong = ex.options.find((o) => !o.correct && o.rules)!;
    const a = gradeGap(d, ex, wrong);
    expect(a.correct).toBe(false);
    expect(a.givenCategory).toBe(wrong.kind);
    expect(a.tags).toContain(`trap:${wrong.kind}`);
    expect(a.tags).toContain(`rel-rule:${wrong.rules![0]}`);
    expect(a.slot).toBe(ex.lineIdx);
    expect(a.expected).toBe(d.lines[ex.lineIdx].text);
  });
  it('marks partner gaps', () => {
    const partner = buildGapExercises(d).find((e) => d.lines[e.lineIdx].who === 'A')!;
    expect(gradeGap(d, partner, partner.options[0]).tags).toContain('gap-who:partner');
  });
});

describe('dialogStatus', () => {
  const gaps = gapLines(d);
  const run = (...ok: boolean[]) => ok.map((c, i) => att(gaps[i], c));
  it('new / started / done / errors', () => {
    expect(dialogStatus(d, [])).toBe('new');
    expect(dialogStatus(d, run(true, true))).toBe('started');
    expect(dialogStatus(d, run(true, true, true, true))).toBe('done');
    expect(dialogStatus(d, run(true, false))).toBe('errors');
  });
  it('the latest run decides; an unfinished clean run keeps the previous result', () => {
    expect(dialogStatus(d, [...run(true, false, true, true), ...run(true, true, true, true)])).toBe('done');
    expect(dialogStatus(d, [...run(true, true, true, true), ...run(true, false)])).toBe('errors');
    expect(dialogStatus(d, [...run(true, false, true, true), ...run(true)])).toBe('errors');
  });
  it('dialogStatuses ignores other modules and sorts by time', () => {
    const list = [...run(true, true, true, true)].reverse();
    const other = { ...att(gaps[0], false), module: 'chunks' };
    expect(dialogStatuses([d], [...list, other]).get(d.id)).toBe('done');
  });
});

describe('nextDialog', () => {
  it('goes forward and wraps around', () => {
    expect(nextDialog(dialogs, dialogs[0].id)).toBe(dialogs[1]);
    expect(nextDialog(dialogs, dialogs[dialogs.length - 1].id)).toBe(dialogs[0]);
  });
});
