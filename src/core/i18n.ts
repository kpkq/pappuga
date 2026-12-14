/**
 * Язык интерфейса (SPEC §14): русский или польский. Без библиотек — строки обоих языков
 * лежат рядом в месте использования: t({ ru: 'Тренировка', pl: 'Trening' }).
 * Контент (правила, переводы чанков, задания диалогов) не переводится.
 */
import { useSyncExternalStore } from 'react';

export type Lang = 'ru' | 'pl';
export const LANGS: Lang[] = ['ru', 'pl'];

export interface Msg {
  ru: string;
  pl: string;
}

const KEY = 'plapp.lang';

function loadLang(): Lang {
  try {
    const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    return v === 'pl' ? 'pl' : 'ru';
  } catch {
    return 'ru';
  }
}

let current: Lang = loadLang();
const listeners = new Set<() => void>();

export const getLang = (): Lang => current;

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* хранилище недоступно — язык проживёт до перезагрузки */
  }
  applyLang();
  listeners.forEach((l) => l());
}

/** Атрибут lang у <html> — для переносов, озвучки и проверки орфографии. */
export function applyLang() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = current;
  document.title = current === 'pl' ? 'Pappuga — trener polskiego' : 'Pappuga — тренажёр польского';
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Подписка на язык: компонент перерисуется при смене. Достаточно вызвать в корне приложения. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

/** Строка на текущем языке. */
export const t = (m: Msg): string => m[current];

/** Формы слова по числу: [1, 2–4, 5+] — у русского и польского по три формы. */
export interface PluralMsg {
  ru: [one: string, few: string, many: string];
  pl: [one: string, few: string, many: string];
}

const rules: Record<Lang, Intl.PluralRules> = {
  ru: new Intl.PluralRules('ru'),
  pl: new Intl.PluralRules('pl'),
};

/** Слово в нужной форме для числа n (само число не добавляется). */
export function tp(n: number, m: PluralMsg): string {
  const [one, few, many] = m[current];
  const cat = rules[current].select(n);
  return cat === 'one' ? one : cat === 'few' ? few : many;
}

/** Словарь-константа с геттерами: RECORD[key] — строка на текущем языке. */
export function localized<K extends string>(src: Record<K, Msg>): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of Object.keys(src) as K[]) {
    Object.defineProperty(out, k, { get: () => t(src[k]), enumerable: true });
  }
  return out;
}

/** Только для тестов: переключить язык без localStorage и подписчиков. */
export function __setLangForTest(lang: Lang) {
  current = lang;
}
