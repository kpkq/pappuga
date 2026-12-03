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
import { ALL_MODES, POS_FILTERS, type CasesMode, type PosFilter } from './exercises';
import { attemptKey } from './progress';
import { t } from '../../core/i18n';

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
  /** Части речи, отмеченные при открытии формы подхода (все три = без фильтра) */
  defaultPos: PosFilter[];
  /** При открытии формы подхода выбран чип «Словосочетания» (вместо defaultPos) */
  defaultPairsOnly: boolean;
}

export const INTERVAL_PRESETS = [
  { id: 'dense', get title() { return t({ ru: 'Плотно', pl: 'Gęsto' }); }, days: [1, 2, 4, 7, 14] },
  { id: 'normal', get title() { return t({ ru: 'Обычно', pl: 'Normalnie' }); }, days: INTERVAL_DAYS },
  { id: 'sparse', get title() { return t({ ru: 'Редко', pl: 'Rzadko' }); }, days: [2, 5, 12, 30, 60] },
];

export const DEFAULT_CASES_PREFS: CasesPrefs = {
  newQuota: SMART_NEW_QUOTA,
  newPerDay: 0,
  counts: [10, 20, 30],
  intervals: INTERVAL_DAYS,
  knownAfterDays: KNOWN_AFTER_DAYS,
  visibleModes: ALL_MODES,
  defaultPos: POS_FILTERS.map((p) => p.id),
  defaultPairsOnly: false,
};

export const casesPrefs = prefsStore<CasesPrefs>('plapp.cases.prefs', DEFAULT_CASES_PREFS, (p) => {
  const modes = ALL_MODES.filter((m) => p.visibleModes.includes(m));
  // в старых настройках поля нет — значит все части речи
  const pos = POS_FILTERS.map((x) => x.id).filter((id) => (p.defaultPos ?? []).includes(id));
  return {
    newQuota: clampInt(p.newQuota, 0, 10, SMART_NEW_QUOTA),
    newPerDay: clampInt(p.newPerDay, 0, 500, 0),
    counts: sanitizeCountChoices(p.counts, DEFAULT_CASES_PREFS.counts),
    intervals: sanitizeIntervals(p.intervals, INTERVAL_DAYS),
    knownAfterDays: clampInt(p.knownAfterDays, 2, 5, KNOWN_AFTER_DAYS),
    visibleModes: modes.length ? modes : ALL_MODES,
    defaultPos: pos.length ? pos : DEFAULT_CASES_PREFS.defaultPos,
    defaultPairsOnly: p.defaultPairsOnly === true,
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

