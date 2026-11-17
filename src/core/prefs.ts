/**
 * Хранилище настроек (SPEC §10, этап 13) в localStorage. Ядро не знает, какие настройки бывают:
 * модуль передаёт ключ, значения по умолчанию и функцию проверки.
 * Сохранённое сливается с умолчаниями — новые поля появляются сами, битые значения отбрасываются.
 */
export interface PrefsStore<T> {
  key: string;
  defaults: T;
  load(): T;
  save(value: T): void;
  reset(): T;
}

export function prefsStore<T extends object>(key: string, defaults: T, sanitize: (raw: T) => T = (x) => x): PrefsStore<T> {
  return {
    key,
    defaults,
    load() {
      try {
        const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
        if (!raw) return defaults;
        const saved = JSON.parse(raw) as unknown;
        if (!saved || typeof saved !== 'object') return defaults;
        // поля, тип которых не совпал с умолчанием, — отбрасываем
        const merged = { ...defaults } as Record<string, unknown>;
        for (const [k, v] of Object.entries(saved)) {
          const d = (defaults as Record<string, unknown>)[k];
          if (k in defaults && (d === null || v === null || typeof v === typeof d) && Array.isArray(v) === Array.isArray(d))
            merged[k] = v;
        }
        return sanitize(merged as T);
      } catch {
        return defaults;
      }
    },
    save(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* хранилище недоступно — настройка проживёт до перезагрузки */
      }
    },
    reset() {
      try {
        localStorage.removeItem(key);
      } catch {
        /* не критично */
      }
      return defaults;
    },
  };
}

/** Целое в границах; не число — запасное значение. */
export const clampInt = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/** Интервалы повторения: положительные целые по неубыванию, 1…10 штук. Иначе — запасные. */
export function sanitizeIntervals(v: unknown, fallback: number[]): number[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 10) return fallback;
  const out = v.map((x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x) : NaN));
  if (out.some((x, i) => !(x >= 1 && x <= 365) || (i > 0 && x < out[i - 1]))) return fallback;
  return out;
}

/** «1, 3, 7» → [1, 3, 7]; ошибка — null. */
export function parseIntervals(text: string): number[] | null {
  const parts = text.split(/[\s,;-]+/).filter(Boolean);
  const nums = parts.map(Number);
  const ok = sanitizeIntervals(nums, []);
  return ok.length ? ok : null;
}

/** Из каких длин подхода можно выбрать в настройках. */
export const COUNT_CHOICES = [5, 10, 15, 20, 30, 50];

export function sanitizeCountChoices(v: number[], fallback: number[]): number[] {
  const out = COUNT_CHOICES.filter((n) => v.includes(n));
  return out.length ? out : fallback;
}

/** Ближайшее разрешённое количество вопросов. */
export const nearestCount = (n: number, counts: number[]) =>
  counts.reduce((best, c) => (Math.abs(c - n) < Math.abs(best - n) ? c : best), counts[0]);
