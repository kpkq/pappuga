import { describe, expect, it } from 'vitest';
import { computeStates, hadRecentError, poolOf, startOfDay } from './srs';
import type { Attempt } from './types';

const DAY = 86_400_000;
const t0 = new Date(2026, 10, 10, 12).getTime();
let n = 0;
const att = (itemId: string, correct: boolean, ts: number, tags: string[] = []): Attempt => ({
  id: String(n++),
  ts,
  module: 'cases',
  mode: 'choose-form',
  itemId,
  correct,
  expected: 'a',
  given: 'b',
  tags,
  ms: 1000,
});
const key = (a: Attempt) => a.itemId;

describe('computeStates', () => {
  it('ошибка — статус error и пора повторить', () => {
    const s = computeStates([att('x', true, t0), att('x', false, t0 + 1000)], key, t0 + 2000).get('x')!;
    expect(s).toMatchObject({ status: 'error', due: true, streakDays: 0 });
    expect(poolOf(s)).toBe('errors');
  });

  it('верно один раз — изучается, повторить завтра', () => {
    const states = computeStates([att('x', true, t0)], key, t0 + 1000);
    expect(states.get('x')).toMatchObject({ status: 'learning', due: false, streakDays: 1 });
    expect(states.get('x')!.nextDue).toBe(startOfDay(t0) + DAY);
    expect(computeStates([att('x', true, t0)], key, t0 + DAY).get('x')!.due).toBe(true);
    expect(poolOf(states.get('x'))).toBe('rest');
  });

  it('несколько верных ответов в один день — это один день', () => {
    const s = computeStates([att('x', true, t0), att('x', true, t0 + 60_000)], key, t0 + 120_000).get('x')!;
    expect(s.streakDays).toBe(1);
  });

  it('верно в срок 3 раза (через 1 и 3 дня) — выучено, интервал 7 дней', () => {
    const list = [att('x', true, t0), att('x', true, t0 + DAY), att('x', true, t0 + 4 * DAY)];
    const s = computeStates(list, key, t0 + 4 * DAY + 1000).get('x')!;
    expect(s).toMatchObject({ status: 'known', streakDays: 3, due: false });
    expect(s.nextDue).toBe(startOfDay(t0 + 4 * DAY) + 7 * DAY);
    expect(computeStates(list, key, t0 + 11 * DAY).get('x')!.due).toBe(true);
  });

  it('досрочный верный ответ шаг не засчитывает и срок не сдвигает', () => {
    // пн, вт — в срок; ср, чт — досрочно (срок — пт); пт — в срок
    const early = [0, 1, 2, 3].map((d) => att('x', true, t0 + d * DAY));
    const s = computeStates(early, key, t0 + 3 * DAY + 1000).get('x')!;
    expect(s).toMatchObject({ status: 'learning', streakDays: 2, due: false });
    expect(s.nextDue).toBe(startOfDay(t0 + DAY) + 3 * DAY);
    const onTime = computeStates([...early, att('x', true, t0 + 4 * DAY)], key, t0 + 4 * DAY + 1000).get('x')!;
    expect(onTime).toMatchObject({ status: 'known', streakDays: 3 });
    // много верных ответов в один день — один шаг
    const sameDay = [1, 2, 3].map((h) => att('y', true, t0 + h * 1000));
    expect(computeStates(sameDay, key, t0 + 4000).get('y')!.streakDays).toBe(1);
  });

  it('досрочная ошибка всё равно сбрасывает серию', () => {
    const list = [att('x', true, t0), att('x', true, t0 + DAY), att('x', false, t0 + 2 * DAY), att('x', true, t0 + 2 * DAY + 1)];
    expect(computeStates(list, key, t0 + 2 * DAY + 2).get('x')).toMatchObject({ status: 'learning', streakDays: 1 });
  });

  it('ошибка обнуляет серию', () => {
    const list = [
      att('x', true, t0),
      att('x', true, t0 + DAY),
      att('x', false, t0 + 2 * DAY),
      att('x', true, t0 + 3 * DAY),
    ];
    expect(computeStates(list, key, t0 + 3 * DAY + 1).get('x')).toMatchObject({ status: 'learning', streakDays: 1 });
  });

  it('свои интервалы модуля', () => {
    // в срок: 0, +1, +2, +3, +5, +7 дней
    const list = [0, 1, 3, 6, 11, 18].map((d) => att('x', true, t0 + d * DAY));
    const s = computeStates(list, key, t0 + 18 * DAY, { intervals: [1, 2, 3, 5, 7] }).get('x')!;
    expect(s.streakDays).toBe(6);
    expect(s.nextDue).toBe(startOfDay(t0 + 18 * DAY) + 7 * DAY);
  });

  it('«удержанные» ответы не продвигают интервал и не рвут серию', () => {
    const holds = (a: Attempt) => a.tags.includes('hinted');
    const after = computeStates([att('x', true, t0), att('x', true, t0 + DAY, ['hinted'])], key, t0 + DAY + 1, {
      holds,
    }).get('x')!;
    expect(after).toMatchObject({ status: 'learning', streakDays: 1 });
    const onlyHinted = computeStates([att('x', false, t0), att('x', true, t0 + 1000, ['hinted'])], key, t0 + 2000, {
      holds,
    }).get('x')!;
    expect(onlyHinted).toMatchObject({ status: 'learning', streakDays: 0, due: true });
  });

  it('новое задание и пропуск ключей', () => {
    expect(poolOf(undefined)).toBe('new');
    expect(computeStates([att('x', true, t0)], () => null).size).toBe(0);
  });
});

describe('недавние ошибки (группа «Ошибки»)', () => {
  const now = t0 + 10 * DAY;
  it('исправленная сегодня ошибка — в «Ошибках», вчерашняя исправленная — уже нет', () => {
    const today = startOfDay(now);
    const st = computeStates(
      [
        att('a', false, today + 1000),
        att('a', true, today + 2000),
        att('b', false, today - 1000),
        att('b', true, today + 3000),
      ],
      key,
      now,
    );
    expect(st.get('a')!.lastErrorTs).toBe(today + 1000);
    expect(hadRecentError(st.get('a'), now)).toBe(true);
    expect(hadRecentError(st.get('b'), now)).toBe(false); // ошибка вчера в 23:59
    expect(poolOf(st.get('a'))).not.toBe('errors'); // «Умная» его первым не берёт
  });
  it('последний ответ неверный — в «Ошибках», как бы давно ни был', () => {
    const st = computeStates([att('c', false, now - 30 * DAY)], key, now);
    expect(hadRecentError(st.get('c'), now)).toBe(true);
  });
  it('без ошибок и без ответов — нет', () => {
    const st = computeStates([att('d', true, now)], key, now);
    expect(st.get('d')!.lastErrorTs).toBeUndefined();
    expect(hadRecentError(st.get('d'), now)).toBe(false);
    expect(hadRecentError(undefined, now)).toBe(false);
  });
});
