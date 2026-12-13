// «Активность»: сколько заданий решено в каждый день (SPEC §7, §12.6).
import { startOfDay } from '../srs';
import type { Attempt } from '../types';
import { shiftDay } from './levels';

export interface DayActivity {
  /** Начало дня */
  day: number;
  /** Решено заданий */
  total: number;
  /** Из них верно (составное задание верно, только если верны все его части) */
  correct: number;
}

/**
 * Задания по дням: последний день — сегодня; с первого дня с ответами, но не больше `days`
 * и не меньше `minDays`. Дни без занятий — нули. Части составного ответа (partOf) — не отдельные
 * задания: ошибка в любой части делает задание неверным.
 */
export function activityByDay(
  attempts: Attempt[],
  now: number = Date.now(),
  opts: { days?: number; minDays?: number } = {},
): DayActivity[] {
  const { days = 30, minDays = 7 } = opts;
  const wrongParts = new Set(attempts.filter((a) => a.partOf && !a.correct).map((a) => a.partOf));
  const today = startOfDay(now);
  const first = attempts.reduce((m, a) => Math.min(m, a.ts), Infinity);
  let span = days;
  for (let n = minDays; n < days; n++)
    if (shiftDay(today, -(n - 1)) <= first) {
      span = n;
      break;
    }
  const out: DayActivity[] = [];
  const index = new Map<number, DayActivity>();
  for (let i = span - 1; i >= 0; i--) {
    const d: DayActivity = { day: shiftDay(today, -i), total: 0, correct: 0 };
    out.push(d);
    index.set(d.day, d);
  }
  for (const a of attempts) {
    if (a.partOf) continue;
    const d = index.get(startOfDay(a.ts));
    if (!d) continue;
    d.total++;
    if (a.correct && !wrongParts.has(a.id)) d.correct++;
  }
  return out;
}
