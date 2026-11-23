// Прохождение диалога (SPEC §13.3–13.4): варианты на пропусках, оценка, теги, статусы.
import type { AttemptDraft } from '../../core/session/useSession';
import type { Attempt } from '../../core/types';
import { shuffle, type Rng } from '../../core/random';
import type { Dialog, Speaker, TrapKind } from './types';

export const MODULE = 'dialogs';
export const MODE = 'choose-line';

export interface GapOption {
  text: string;
  correct: boolean;
  kind?: TrapKind;
  why?: string;
  rules?: string[];
}

/** Задание = один пропуск диалога. Варианты перемешаны при сборке. */
export interface GapExercise {
  key: string;
  dialogId: string;
  /** Индекс реплики в dialog.lines */
  lineIdx: number;
  options: GapOption[];
}

export const userRole = (d: Dialog): Speaker => (d.roles.A.user ? 'A' : 'B');
export const isUserLine = (d: Dialog, lineIdx: number) => d.lines[lineIdx]?.who === userRole(d);

/** Индексы реплик-пропусков по порядку. */
export const gapLines = (d: Dialog): number[] => d.lines.flatMap((l, i) => (l.gap ? [i] : []));

export function buildGapExercises(d: Dialog, rng: Rng = Math.random): GapExercise[] {
  const run = Date.now().toString(36);
  return gapLines(d).map((i) => {
    const line = d.lines[i];
    const options: GapOption[] = [
      { text: line.text, correct: true },
      ...line.gap!.traps.map((t) => ({ text: t.text, correct: false, kind: t.kind, why: t.why, rules: t.rules })),
    ];
    return { key: `${d.id}#${i}#${run}`, dialogId: d.id, lineIdx: i, options: shuffle(options, rng) };
  });
}

/** Теги попытки (SPEC §13.4). trap:* и rel-rule:* — только у неверного ответа. */
export function gapTags(d: Dialog, lineIdx: number, chosen: GapOption): string[] {
  return [
    `module:${MODULE}`,
    `mode:${MODE}`,
    `dialog:${d.id}`,
    `theme:${d.theme}`,
    `level:${d.level}`,
    `gap-who:${isUserLine(d, lineIdx) ? 'user' : 'partner'}`,
    ...(chosen.correct ? [] : [`trap:${chosen.kind}`, ...(chosen.rules ?? []).map((r) => `rel-rule:${r}`)]),
  ];
}

export function gradeGap(d: Dialog, ex: GapExercise, chosen: GapOption): AttemptDraft {
  return {
    module: MODULE,
    mode: MODE,
    itemId: d.id,
    slot: ex.lineIdx,
    correct: chosen.correct,
    expected: d.lines[ex.lineIdx].text,
    given: chosen.text,
    ...(chosen.correct ? {} : { givenCategory: chosen.kind }),
    tags: gapTags(d, ex.lineIdx, chosen),
  };
}

/**
 * Статус диалога по истории:
 * new — нет попыток; started — начат, но ни одно прохождение не закончено и ошибок нет;
 * errors — в последнем прохождении есть ошибка; done — последнее законченное прохождение без ошибок.
 */
export type DialogStatus = 'new' | 'started' | 'errors' | 'done';

/** Прохождения диалога: новое начинается с ответа на первый пропуск. attempts — по времени. */
export function dialogRuns(d: Dialog, attempts: Attempt[]): Attempt[][] {
  const first = gapLines(d)[0];
  const runs: Attempt[][] = [];
  for (const a of attempts) {
    if (a.module !== MODULE || a.itemId !== d.id) continue;
    if (a.slot === first || !runs.length) runs.push([a]);
    else runs[runs.length - 1].push(a);
  }
  return runs;
}

export function dialogStatus(d: Dialog, attempts: Attempt[]): DialogStatus {
  const runs = dialogRuns(d, attempts);
  if (!runs.length) return 'new';
  const total = gapLines(d).length;
  for (let i = runs.length - 1; i >= 0; i--) {
    const run = runs[i];
    if (run.some((a) => !a.correct)) return 'errors';
    if (run.length >= total) return 'done';
  }
  return 'started';
}

/** Статусы всех диалогов — один проход по истории. */
export function dialogStatuses(dialogs: Dialog[], attempts: Attempt[]): Map<string, DialogStatus> {
  const sorted = attempts.filter((a) => a.module === MODULE).sort((a, b) => a.ts - b.ts);
  const byDialog = new Map<string, Attempt[]>();
  for (const a of sorted) {
    const list = byDialog.get(a.itemId);
    if (list) list.push(a);
    else byDialog.set(a.itemId, [a]);
  }
  return new Map(dialogs.map((d) => [d.id, dialogStatus(d, byDialog.get(d.id) ?? [])]));
}

/** Следующий диалог после текущего: дальше в той же теме, затем — в следующих темах, по кругу. */
export function nextDialog(ordered: Dialog[], currentId: string): Dialog | undefined {
  const i = ordered.findIndex((d) => d.id === currentId);
  if (i < 0 || ordered.length < 2) return undefined;
  return ordered[(i + 1) % ordered.length];
}
