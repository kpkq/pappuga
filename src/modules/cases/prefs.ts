import { clampInt, prefsStore, sanitizeCountChoices, sanitizeIntervals } from '../../core/prefs';
import {
  computeStates,
  introducedToday,
  INTERVAL_DAYS,
  KNOWN_AFTER_DAYS,
  newLeftToday,
  SMART_NEW_QUOTA,
  type ItemState,
  type SmartOptions,
} from '../../core/srs';
import type { Attempt } from '../../core/types';
import { ALL_MODES, type CasesMode } from './exercises';
import { attemptKey } from './progress';

export { COUNT_CHOICES, nearestCount } from '../../core/prefs';

/** Настройки модуля «Падежи» (SPEC §10, этап 13). Ключ — в стиле plapp.*, не переименовывать. */
export interface CasesPrefs {
  newQuota: number;
  /** 0 — без лимита */
  newPerDay: number;
  counts: number[];
  intervals: number[];
  knownAfterDays: number;
  /** Режимы, которые видны в форме подхода */
  visibleModes: CasesMode[];
}

export const INTERVAL_PRESETS = [
  { id: 'dense', title: 'Плотно', days: [1, 2, 4, 7, 14] },
  { id: 'normal', title: 'Обычно', days: INTERVAL_DAYS },
  { id: 'sparse', title: 'Редко', days: [2, 5, 12, 30, 60] },
];

export const DEFAULT_CASES_PREFS: CasesPrefs = {
  newQuota: SMART_NEW_QUOTA,
  newPerDay: 0,
  counts: [10, 20, 30],
  intervals: INTERVAL_DAYS,
  knownAfterDays: KNOWN_AFTER_DAYS,
  visibleModes: ALL_MODES,
};

export const casesPrefs = prefsStore<CasesPrefs>('plapp.cases.prefs', DEFAULT_CASES_PREFS, (p) => {
  const modes = ALL_MODES.filter((m) => p.visibleModes.includes(m));
  return {
    newQuota: clampInt(p.newQuota, 0, 10, SMART_NEW_QUOTA),
    newPerDay: clampInt(p.newPerDay, 0, 500, 0),
    counts: sanitizeCountChoices(p.counts, DEFAULT_CASES_PREFS.counts),
    intervals: sanitizeIntervals(p.intervals, INTERVAL_DAYS),
    knownAfterDays: clampInt(p.knownAfterDays, 2, 5, KNOWN_AFTER_DAYS),
    visibleModes: modes.length ? modes : ALL_MODES,
  };
});

/** Статусы заданий падежей по настройкам. */
export const caseStates = (attempts: Attempt[], now: number = Date.now(), prefs: CasesPrefs = casesPrefs.load()) =>
  computeStates(attempts, attemptKey, now, { intervals: prefs.intervals, knownAfterDays: prefs.knownAfterDays });

/** Новое задание — предложение-слот (или клетка таблицы) по любому навыку: ключ без навыка. */
const itemOfKey = (key: string) => key.slice(key.indexOf('|') + 1);

export function casesSmart(
  states: Map<string, ItemState>,
  prefs: CasesPrefs = casesPrefs.load(),
  now = Date.now(),
): SmartOptions {
  return {
    newQuota: prefs.newQuota,
    newLeft: newLeftToday(prefs.newPerDay, introducedToday(states, now, itemOfKey)),
  };
}

