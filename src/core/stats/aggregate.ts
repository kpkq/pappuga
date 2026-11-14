import type { Attempt } from '../types';

export interface Bucket {
  key: string; // значение после префикса: "D", "neg_genitive"; для тегов без префикса — сам тег
  total: number;
  correct: number;
  accuracy: number; // 0..1
}

const bucket = (key: string, total: number, correct: number): Bucket => ({
  key,
  total,
  correct,
  accuracy: total ? correct / total : 0,
});

export function overall(attempts: Attempt[]): Bucket {
  return bucket('all', attempts.length, attempts.filter((a) => a.correct).length);
}

/** Значения тега с префиксом: tagValues(["case:D","rule:x"], "case") → ["D"]. */
export function tagValues(tags: string[], prefix: string): string[] {
  const p = `${prefix}:`;
  return tags.filter((t) => t.startsWith(p)).map((t) => t.slice(p.length));
}

/** Точность по значениям тега с префиксом ("case" → D, B, ...). */
export function byPrefix(attempts: Attempt[], prefix: string): Bucket[] {
  const m = new Map<string, { total: number; correct: number }>();
  for (const a of attempts) {
    for (const v of tagValues(a.tags, prefix)) {
      const e = m.get(v) ?? { total: 0, correct: 0 };
      e.total++;
      if (a.correct) e.correct++;
      m.set(v, e);
    }
  }
  return [...m.entries()].map(([k, e]) => bucket(k, e.total, e.correct));
}

/** Сравнение «с тегом / без тега» (например, exception). */
export function withWithout(attempts: Attempt[], tag: string): { with: Bucket; without: Bucket } {
  const w = attempts.filter((a) => a.tags.includes(tag));
  const wo = attempts.filter((a) => !a.tags.includes(tag));
  return { with: overall(w), without: overall(wo) };
  // key у обоих 'all' — здесь он не нужен
}

/**
 * Матрица путаницы: ожидаемая категория берётся из тега `${prefix}:X`,
 * выбранная — из attempt.givenCategory. Учитываются только ошибки.
 * Результат: map[expected][given] = count.
 */
export function confusion(attempts: Attempt[], prefix: string): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const a of attempts) {
    if (a.correct || !a.givenCategory) continue;
    const [expected] = tagValues(a.tags, prefix);
    if (!expected || expected === a.givenCategory) continue;
    out[expected] ??= {};
    out[expected][a.givenCategory] = (out[expected][a.givenCategory] ?? 0) + 1;
  }
  return out;
}

export interface WeakSpot extends Bucket {
  tag: string; // полный тег: "rule:neg_genitive"
}

/**
 * Слабые места: теги из заданных префиксов (и отдельные теги без префикса),
 * у которых не меньше minAttempts попыток, отсортированные по худшей точности.
 */
export function weakSpots(
  attempts: Attempt[],
  opts: { prefixes: string[]; plainTags?: string[]; minAttempts?: number; limit?: number },
): WeakSpot[] {
  const { prefixes, plainTags = [], minAttempts = 5, limit = 5 } = opts;
  const spots: WeakSpot[] = [];
  for (const p of prefixes)
    for (const b of byPrefix(attempts, p)) spots.push({ ...b, tag: `${p}:${b.key}` });
  for (const t of plainTags) {
    const b = overall(attempts.filter((a) => a.tags.includes(t)));
    spots.push({ ...b, key: t, tag: t });
  }
  return spots
    .filter((s) => s.total >= minAttempts && s.accuracy < 1)
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    .slice(0, limit);
}

/** Локальная дата YYYY-MM-DD. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Ответы по дням (только дни с ответами), по возрастанию даты. */
export function daily(attempts: Attempt[]): Bucket[] {
  const m = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const k = dayKey(a.ts);
    m.set(k, [...(m.get(k) ?? []), a]);
  }
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, list]) => ({ ...overall(list), key: k }));
}

/** Серия: сколько дней подряд (включая сегодня или вчера) были ответы. */
export function streak(attempts: Attempt[], now: number = Date.now()): number {
  const days = new Set(attempts.map((a) => dayKey(a.ts)));
  const d = new Date(now);
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1); // сегодня ещё не занимался — серия не прервана
  let n = 0;
  while (days.has(dayKey(d.getTime()))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
