import { normalize } from '../chunks/check';
import { LEVELS } from '../chunks/types';
import type { DialogTheme } from './themes';
import { TRAP_KINDS, type Dialog } from './types';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);
const strList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

/** Ограничения на размер диалога (SPEC §13.2). */
export const LINES_MIN = 6;
export const LINES_MAX = 12;
/** Каждая реплика пользователя — пропуск, их не меньше USER_GAPS_MIN; у собеседника — не больше PARTNER_GAPS_MAX. */
export const USER_GAPS_MIN = 3;
export const PARTNER_GAPS_MAX = 2;
/** Ловушек на пропуск: из них SENSE_TRAPS_PER_GAP смысловых (sense), остальные — на форму. */
export const TRAPS_PER_GAP = 5;
export const SENSE_TRAPS_PER_GAP = 2;

/**
 * themes — главные темы (§13.1), ruleIds — id правил «Падежей», chunkIds — id чанков.
 */
export function validateDialogs(
  dialogs: Dialog[],
  themes: DialogTheme[],
  ruleIds: Set<string>,
  chunkIds: Set<string>,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const themeIds = new Set(themes.map((t) => t.id));
  const seen = new Set<string>();

  dialogs.forEach((d, i) => {
    const at = `dialog ${d?.id ?? `#${i}`}`;
    const err = (m: string) => errors.push(`${at}: ${m}`);

    if (!isStr(d.id)) err('нет id');
    else if (seen.has(d.id)) err('повтор id');
    else seen.add(d.id);
    if (!themeIds.has(d.theme)) err(`неизвестная главная тема «${d.theme}» (нужна группа или тема без группы)`);
    if (!isStr(d.title)) err('нет title');
    if (d.setting !== undefined && !isStr(d.setting)) err('setting — непустая строка');
    if (!oneOf(LEVELS, d.level)) err(`неизвестный level «${d.level}»`);

    const roles = d.roles;
    if (!roles || typeof roles !== 'object') err('нет roles');
    else {
      for (const r of ['A', 'B'] as const) if (!isStr(roles[r]?.name)) err(`у роли ${r} нет name`);
      const users = (['A', 'B'] as const).filter((r) => roles[r]?.user === true).length;
      if (users !== 1) err('роль пользователя (user: true) должна быть ровно у одной роли');
    }

    if (!Array.isArray(d.lines)) return err('нет lines');
    if (d.lines.length < LINES_MIN || d.lines.length > LINES_MAX)
      err(`реплик ${d.lines.length}, нужно ${LINES_MIN}–${LINES_MAX}`);
    const userRole = roles && (['A', 'B'] as const).find((r) => roles[r]?.user === true);
    if (userRole) {
      const mine = d.lines.map((l, j) => [l, j] as const).filter(([l]) => l?.who === userRole);
      for (const [l, j] of mine) if (l.gap === undefined) err(`реплика ${j + 1}: реплика пользователя должна быть пропуском`);
      if (mine.length < USER_GAPS_MIN) err(`реплик пользователя ${mine.length}, нужно не меньше ${USER_GAPS_MIN}`);
      const partnerGaps = d.lines.filter((l) => l?.who !== userRole && l?.gap !== undefined).length;
      if (partnerGaps > PARTNER_GAPS_MAX) err(`пропусков у собеседника ${partnerGaps}, можно не больше ${PARTNER_GAPS_MAX}`);
    }
    if (d.lines[0]?.gap) err('первая реплика не может быть пропуском');

    d.lines.forEach((l, j) => {
      const lat = `реплика ${j + 1}`;
      if (l.who !== 'A' && l.who !== 'B') err(`${lat}: who — A или B`);
      if (!isStr(l.text)) err(`${lat}: нет text`);
      if (!isStr(l.ru)) err(`${lat}: нет ru`);
      if (l.chunks !== undefined) {
        if (!strList(l.chunks)) err(`${lat}: chunks — массив строк`);
        else for (const c of l.chunks) if (!chunkIds.has(c)) err(`${lat}: неизвестный чанк «${c}»`);
      }
      if (l.gap === undefined) return;
      if (!isStr(l.gap?.task)) err(`${lat}: нет task (задания)`);
      const accept = l.gap?.accept;
      if (accept !== undefined && !strList(accept)) err(`${lat}: accept — массив строк`);
      const traps = l.gap?.traps;
      if (!Array.isArray(traps) || traps.length !== TRAPS_PER_GAP) return err(`${lat}: нужно ровно ${TRAPS_PER_GAP} ловушек`);
      const sense = traps.filter((t) => t?.sense === true).length;
      if (sense !== SENSE_TRAPS_PER_GAP)
        err(`${lat}: смысловых ловушек (sense) ${sense}, нужно ${SENSE_TRAPS_PER_GAP}, остальные — на форму`);
      if (traps.some((t) => t?.sense !== undefined && t.sense !== true)) err(`${lat}: sense — только true`);
      const correct = [l.text, ...(strList(accept) ? accept : [])].filter(isStr).map(normalize);
      const forms = new Set(correct);
      traps.forEach((t, k) => {
        const tat = `${lat}, ловушка ${k + 1}`;
        if (!isStr(t?.text)) return err(`${tat}: нет text`);
        const n = normalize(t.text);
        if (forms.has(n)) err(`${tat}: совпадает с верной репликой (accept) или другой ловушкой`);
        forms.add(n);
        if (!oneOf(TRAP_KINDS, t.kind)) err(`${tat}: неизвестный kind «${t.kind}»`);
        if (!isStr(t.why)) err(`${tat}: нет why`);
        if (t.rules !== undefined) {
          if (!strList(t.rules)) err(`${tat}: rules — массив строк`);
          else for (const r of t.rules) if (!ruleIds.has(r)) err(`${tat}: неизвестное правило «${r}»`);
        }
      });
    });
  });
  return { errors, warnings };
}

/** Чанки, которые не встречаются ни в одном диалоге (SPEC §13.6). */
export function chunksWithoutDialog(dialogs: Dialog[], chunkIds: string[]): string[] {
  const used = new Set(dialogs.flatMap((d) => d.lines.flatMap((l) => l.chunks ?? [])));
  return chunkIds.filter((id) => !used.has(id));
}

/** Отчёт: диалоги по темам и уровням, ловушки по типам. */
export function dialogsReport(dialogs: Dialog[], themes: DialogTheme[]): string {
  const tally = (keys: string[]) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m].map(([k, n]) => `${k} ${n}`).join(', ') || '—';
  };
  const byTheme = themes
    .map((t) => [t.title, dialogs.filter((d) => d.theme === t.id).length] as const)
    .filter(([, n]) => n > 0)
    .map(([title, n]) => `${title}: ${n}`)
    .join(', ');
  const traps = dialogs.flatMap((d) => d.lines.flatMap((l) => l.gap?.traps.map((t) => t.kind) ?? []));
  const gaps = dialogs.reduce((s, d) => s + d.lines.filter((l) => l.gap).length, 0);
  return [
    `Диалогов: ${dialogs.length} (пропусков: ${gaps})`,
    `  по темам: ${byTheme || '—'}`,
    `  по уровням: ${tally(dialogs.map((d) => d.level))}`,
    `  ловушки: ${tally(traps)}`,
  ].join('\n');
}
