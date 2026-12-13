// «Уровни памяти» и «Динамика» падежей (SPEC §11): по навыку, пара — одно задание.
import {
  levelHistory,
  levelOf,
  MEMORY_LEVELS,
  zeroCounts,
  type DayLevels,
  type LevelThresholds,
  type MemoryLevel,
} from '../../core/stats/levels';
import type { Attempt } from '../../core/types';
import { taskState, type StateMap, type Task } from './exercises';
import { attemptKey } from './progress';

/** Задания по уровням: уровень → ключи заданий. */
export function taskLevels(tasks: Task[], states: StateMap, th: LevelThresholds): Record<MemoryLevel, string[]> {
  const out = Object.fromEntries(MEMORY_LEVELS.map((l) => [l, [] as string[]])) as Record<MemoryLevel, string[]>;
  for (const task of tasks) out[levelOf(taskState(task, states), th)].push(task.key);
  return out;
}

/**
 * Динамика: уровни заданий в конце каждого дня. statesAt — статусы по ответам до конца дня.
 * Ошибки за день — только по ответам на задания этого набора.
 */
export function taskHistory(
  attempts: Attempt[],
  tasks: Task[],
  statesAt: (upto: Attempt[], end: number) => StateMap,
  th: LevelThresholds,
  now: number = Date.now(),
): DayLevels[] {
  const keys = new Set(tasks.flatMap((x) => [x.key, ...(x.extraKeys ?? [])]));
  return levelHistory(
    attempts.filter((a) => {
      const k = attemptKey(a);
      return k !== null && keys.has(k);
    }),
    (upto, end) => {
      const states = statesAt(upto, end);
      const counts = zeroCounts();
      for (const task of tasks) counts[levelOf(taskState(task, states), th)]++;
      return counts;
    },
    now,
  );
}
