import { t } from './i18n';
import type { Attempt } from './types';

/**
 * Резервная копия (SPEC §10, этап 13b): все попытки + ключи `plapp.*` из localStorage
 * (настройки, отметки «Уже знаю»). Незаконченные подходы в копию не входят.
 * Префикс `plapp` — от рабочего названия, не менять.
 */
export const BACKUP_APP = 'pappuga';
export const BACKUP_VERSION = 1;
const PREFIX = 'plapp.';

export interface Backup {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: number;
  attempts: Attempt[];
  storage: Record<string, string>;
}

/** Ключ попадает в копию: наш префикс, но не незаконченный подход. */
export const isBackupKey = (key: string) => key.startsWith(PREFIX) && !key.endsWith('.activeSession');

export function makeBackup(attempts: Attempt[], storage: Record<string, string>, now = Date.now()): Backup {
  const kept = Object.fromEntries(Object.entries(storage).filter(([k]) => isBackupKey(k)));
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now, attempts, storage: kept };
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Попытка выглядит целой: обязательные поля нужного типа. */
export function isAttempt(v: unknown): v is Attempt {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  return (
    isStr(a.id) &&
    isNum(a.ts) &&
    isStr(a.module) &&
    isStr(a.mode) &&
    isStr(a.itemId) &&
    typeof a.correct === 'boolean' &&
    isStr(a.expected) &&
    isStr(a.given) &&
    Array.isArray(a.tags) &&
    a.tags.every(isStr) &&
    isNum(a.ms) &&
    (a.slot === undefined || isNum(a.slot))
  );
}

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

/** Разобрать файл копии. Любая ошибка — сообщение по-русски, ничего не применяется. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: t({ ru: 'Файл не похож на JSON.', pl: 'Plik nie wygląda na JSON.' }) };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: t({ ru: 'Файл не похож на копию Pappuga.', pl: 'Plik nie wygląda na kopię Pappuga.' }) };
  const b = raw as Record<string, unknown>;
  if (b.app !== BACKUP_APP) return { ok: false, error: t({ ru: 'Это не копия Pappuga.', pl: 'To nie jest kopia Pappuga.' }) };
  if (!isNum(b.version) || b.version > BACKUP_VERSION)
    return { ok: false, error: t({
        ru: 'Копия сделана более новой версией приложения — обнови страницу.',
        pl: 'Kopię zrobiono nowszą wersją aplikacji — odśwież stronę.',
      }),
    };
  if (!Array.isArray(b.attempts)) return { ok: false, error: t({ ru: 'В копии нет списка попыток.', pl: 'W kopii brak listy odpowiedzi.' }) };
  const bad = b.attempts.findIndex((a) => !isAttempt(a));
  if (bad >= 0) return { ok: false, error: t({ ru: `Попытка №${bad + 1} в копии повреждена.`, pl: `Odpowiedź nr ${bad + 1} w kopii jest uszkodzona.` }) };
  const storage: Record<string, string> = {};
  if (b.storage && typeof b.storage === 'object')
    for (const [k, v] of Object.entries(b.storage)) if (isBackupKey(k) && isStr(v)) storage[k] = v;
  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      version: b.version,
      exportedAt: isNum(b.exportedAt) ? b.exportedAt : 0,
      attempts: b.attempts as Attempt[],
      storage,
    },
  };
}

/** Имя файла: pappuga-2026-11-15.json */
export function backupFileName(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `pappuga-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}
