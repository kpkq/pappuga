import { clampInt, prefsStore, sanitizeCountChoices, sanitizeIntervals } from '../../core/prefs';
import {
  introducedToday,
  KNOWN_AFTER_DAYS,
  newLeftToday,
  SMART_NEW_QUOTA,
  type ItemState,
  type SmartOptions,
} from '../../core/srs';
import { CHUNK_INTERVAL_DAYS, type ChunkSrs } from './progress';
import { t } from '../../core/i18n';

/** Настройки модуля «Чанки» (SPEC §10, этап 13). */
export interface ChunkPrefs {
  newQuota: number;
  /** 0 — без лимита */
  newPerDay: number;
  counts: number[];
  intervals: number[];
  knownAfterDays: number;
  /** Карточка знакомства перед первым упражнением с новым чанком */
  autoIntro: boolean;
  /** Ошибка опускает ступень на одну */
  errorDropsStage: boolean;
  /** В «Пропуске» первые буквы видны сразу */
  freeFirstLetters: boolean;
  /** Ответ, отличающийся только диакритикой, засчитывается */
  lenientDiacritics: boolean;
}

export const CHUNK_INTERVAL_PRESETS = [
  { id: 'dense', get title() { return t({ ru: 'Плотно', pl: 'Gęsto' }); }, days: [1, 1, 2, 3, 5] },
  { id: 'normal', get title() { return t({ ru: 'Обычно', pl: 'Normalnie' }); }, days: CHUNK_INTERVAL_DAYS },
  { id: 'sparse', get title() { return t({ ru: 'Редко', pl: 'Rzadko' }); }, days: [1, 3, 7, 14, 21] },
];

export const DEFAULT_CHUNK_PREFS: ChunkPrefs = {
  newQuota: SMART_NEW_QUOTA,
  newPerDay: 0,
  counts: [10, 20, 30],
  intervals: CHUNK_INTERVAL_DAYS,
  knownAfterDays: KNOWN_AFTER_DAYS,
  autoIntro: true,
  errorDropsStage: true,
  freeFirstLetters: true,
  lenientDiacritics: false,
};

export const chunkPrefs = prefsStore<ChunkPrefs>('plapp.chunks.prefs', DEFAULT_CHUNK_PREFS, (p) => ({
  ...p,
  newQuota: clampInt(p.newQuota, 0, 10, SMART_NEW_QUOTA),
  newPerDay: clampInt(p.newPerDay, 0, 500, 0),
  counts: sanitizeCountChoices(p.counts, DEFAULT_CHUNK_PREFS.counts),
  intervals: sanitizeIntervals(p.intervals, CHUNK_INTERVAL_DAYS),
  knownAfterDays: clampInt(p.knownAfterDays, 2, 5, KNOWN_AFTER_DAYS),
}));

/** Параметры статусов чанков из настроек — для chunkStates. */
export const chunkSrs = (prefs: ChunkPrefs = chunkPrefs.load()): ChunkSrs => ({
  intervals: prefs.intervals,
  knownAfterDays: prefs.knownAfterDays,
});

/** Новое задание — сам чанк (по любому навыку). */
const chunkOfKey = (key: string) => key.slice(key.indexOf('|') + 1);

export function chunkSmart(
  states: Map<string, ItemState>,
  prefs: ChunkPrefs = chunkPrefs.load(),
  now = Date.now(),
): SmartOptions {
  return {
    newQuota: prefs.newQuota,
    newLeft: newLeftToday(prefs.newPerDay, introducedToday(states, now, chunkOfKey)),
  };
}
