import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { dialogs } from './data';
import {
  acceptTypo,
  buildGapExercises,
  canAcceptTypo,
  gradeTyped,
  undoTypo,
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
  it('one exercise per gap, 4 options, exactly one correct', () => {
    const exs = buildGapExercises(d, 'choose-line', seeded());
    expect(exs.map((e) => e.lineIdx)).toEqual(gapLines(d));
    for (const e of exs) {
      expect(e.options).toHaveLength(4);
      expect(e.options.filter((o) => o.correct)).toHaveLength(1);
      expect(e.options.find((o) => o.correct)!.text).toBe(d.lines[e.lineIdx].text);
    }
  });
  it('shows 3 of 5 traps: at least one form trap and one sense trap', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const e of buildGapExercises(d, 'choose-line', seeded(seed))) {
        const traps = d.lines[e.lineIdx].gap!.traps;
        const shown = e.options.filter((o) => !o.correct).map((o) => traps.find((t) => t.text === o.text)!);
        expect(shown.some((t) => t.sense)).toBe(true);
        expect(shown.some((t) => !t.sense)).toBe(true);
      }
    }
  });
});

describe('gradeGap', () => {
  const [ex] = buildGapExercises(d, 'choose-line', seeded());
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
    // ловушки показываются выборочно — берём ловушку с правилом прямо из данных
    const t = d.lines[ex.lineIdx].gap!.traps.find((x) => x.rules)!;
    const wrong = { text: t.text, correct: false, kind: t.kind, why: t.why, rules: t.rules };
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

describe('gradeTyped', () => {
  const ex = buildGapExercises(d, 'type-line')[0];
  const right = d.lines[ex.lineIdx].text;
  const asAttempt = ({ parts: _p, ...draft }: ReturnType<typeof gradeTyped>): Attempt => ({ ...draft, id: 'x', ts: 1, ms: 0 });
  it('accepts the line ignoring case and punctuation', () => {
    const a = gradeTyped(d, ex, right.toLowerCase().replace(/[.,?!]/g, ''));
    expect(a.correct).toBe(true);
    expect(a.mode).toBe('type-line');
    expect(a.tags).toContain('mode:type-line');
  });
  it('typed trap: trap kind and why, no error-kind', () => {
    const trap = d.lines[ex.lineIdx].gap!.traps[0];
    const a = gradeTyped(d, ex, trap.text);
    expect(a.correct).toBe(false);
    expect(a.givenCategory).toBe(trap.kind);
    expect(a.tags).toContain(`trap:${trap.kind}`);
    expect(a.tags.some((t) => t.startsWith('error-kind:'))).toBe(false);
  });
  // опечатка: две соседние буквы в начале длинного слова переставлены; ошибка формы — последняя буква
  const words = right.split(' ');
  const wi = words.findIndex((w) => /^\p{L}{5,}$/u.test(w) && w[1] !== w[2]);
  const withWord = (w: string) => words.map((x, i) => (i === wi ? w : x)).join(' ');
  const long = words[wi];
  it('typo outside the ending can be accepted and becomes correct', () => {
    const a = asAttempt(gradeTyped(d, ex, withWord(long[0] + long[2] + long[1] + long.slice(3)), true));
    expect(a.correct).toBe(false);
    expect(a.typo).toBe(true);
    expect(a.tags).toContain('hinted');
    expect(canAcceptTypo(a)).toBe(true);
    const ok = acceptTypo(a);
    expect(ok.correct).toBe(true);
    expect(ok.tags).toContain('typo-accepted');
    const back = undoTypo(ok);
    expect(back.correct).toBe(false);
    expect(back.tags).not.toContain('typo-accepted');
  });
  it('a different letter in the ending is not a typo', () => {
    const a = asAttempt(gradeTyped(d, ex, withWord(long.slice(0, -1) + (long.endsWith('a') ? 'e' : 'a'))));
    expect(a.typo).toBeUndefined();
    expect(canAcceptTypo(a)).toBe(false);
  });
  it('matching a trap is not a typo', () => {
    const a = asAttempt(gradeTyped(d, ex, d.lines[ex.lineIdx].gap!.traps[0].text));
    expect(canAcceptTypo(a)).toBe(false);
  });
});

describe('dialogStatus', () => {
  const gaps = gapLines(d);
  const run = (...ok: boolean[]) => ok.map((c, i) => att(gaps[i], c));
  // полное прохождение: заданные ответы в начале, остальные пропуски — верно
  const full = (...head: boolean[]) => run(...head, ...Array<boolean>(gaps.length - head.length).fill(true));
  it('new / started / done / errors', () => {
    expect(dialogStatus(d, [])).toBe('new');
    expect(dialogStatus(d, run(true, true))).toBe('started');
    expect(dialogStatus(d, full())).toBe('done');
    expect(dialogStatus(d, run(true, false))).toBe('errors');
  });
  it('typo-accepted is not a mistake (old attempts kept correct: false)', () => {
    const r = full(true, false);
    r[1] = { ...r[1], tags: ['typo-accepted'] };
    expect(dialogStatus(d, r)).toBe('done');
  });
  it('the latest run decides; an unfinished clean run keeps the previous result', () => {
    expect(dialogStatus(d, [...full(true, false), ...full()])).toBe('done');
    expect(dialogStatus(d, [...full(), ...run(true, false)])).toBe('errors');
    expect(dialogStatus(d, [...full(true, false), ...run(true)])).toBe('errors');
  });
  it('dialogStatuses ignores other modules and sorts by time', () => {
    const list = [...full()].reverse();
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
