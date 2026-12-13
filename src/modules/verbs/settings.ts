import { DEFAULT_VERB_SETTINGS, MODE_ORDER, TOP_CHOICES, type VerbMode, type VerbPool, type VerbSettings } from './exercises';

const KEY = 'plapp.verbs.settings';
export const COUNTS = [10, 20, 30];

/** Последний выбор в форме подхода (не настройки модуля). Битые поля — по умолчанию. */
export function loadVerbSettings(): VerbSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_VERB_SETTINGS;
    const saved = JSON.parse(raw) as Partial<VerbSettings>;
    const modes = Array.isArray(saved.modes) ? MODE_ORDER.filter((m) => (saved.modes as VerbMode[]).includes(m)) : [];
    const s: VerbSettings = {
      modes: modes.length ? modes : DEFAULT_VERB_SETTINGS.modes,
      top: Number(saved.top),
      count: Number(saved.count),
      hard: saved.hard === true,
      pool: (['smart', 'new', 'errors', 'due', 'hard', 'all'] as VerbPool[]).includes(saved.pool as VerbPool)
        ? saved.pool!
        : DEFAULT_VERB_SETTINGS.pool,
    };
    if (!TOP_CHOICES.includes(s.top)) s.top = DEFAULT_VERB_SETTINGS.top;
    if (!COUNTS.includes(s.count)) s.count = DEFAULT_VERB_SETTINGS.count;
    return s;
  } catch {
    return DEFAULT_VERB_SETTINGS;
  }
}

export function saveVerbSettings(s: VerbSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* не критично */
  }
}
