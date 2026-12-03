// Прохождение диалога (SPEC §13.3–13.4): варианты на пропусках, ввод, оценка, теги, статусы.
import type { AttemptDraft } from '../../core/session/useSession';
import type { Attempt } from '../../core/types';
import { shuffle, type Rng } from '../../core/random';
import { levenshtein } from '../../ui/diff';
import { checkTyped, normalize } from '../chunks/check';
import type { Dialog, Speaker, TrapKind } from './types';
import { t } from '../../core/i18n';

export const MODULE = 'dialogs';
/** «Выбор» — 4 варианта; «Ввод» — реплику пишешь сам (SPEC §13) */
export type DialogMode = 'choose-line' | 'type-line';
export const DIALOG_MODES: { id: DialogMode; title: string; hint: string }[] = [
  { id: 'choose-line', get title() { return t({ ru: 'Выбор', pl: 'Wybór' }); }, get hint() { return t({ ru: 'из 4 вариантов', pl: 'z 4 wariantów' }); } },
  { id: 'type-line', get title() { return t({ ru: 'Ввод', pl: 'Wpisywanie' }); }, get hint() { return t({ ru: 'пишешь сам', pl: 'piszesz sam' }); } },
];

export const HINTED = 'hinted';
/** Ступень лампочки, видная сразу и бесплатно: первые буквы слов (SPEC §13.3). */
export const FREE_HINT_LEVEL = 1;
/** Ответ с опечаткой в один символ, засчитанный пользователем: остаётся неверным, но ошибкой не считается */
export const TYPO_ACCEPTED = 'typo-accepted';

export interface GapOption {
  text: string;
  correct: boolean;
  kind?: TrapKind;
  why?: string;
  rules?: string[];
}

/** Задание = один пропуск диалога. Варианты перемешаны при сборке (нужны только в «Выборе»). */
export interface GapExercise {
  key: string;
  dialogId: string;
  mode: DialogMode;
  /** Индекс реплики в dialog.lines */
  lineIdx: number;
  options: GapOption[];
}

export const userRole = (d: Dialog): Speaker => (d.roles.A.user ? 'A' : 'B');
export const isUserLine = (d: Dialog, lineIdx: number) => d.lines[lineIdx]?.who === userRole(d);

/** Индексы реплик-пропусков по порядку. */
export const gapLines = (d: Dialog): number[] => d.lines.flatMap((l, i) => (l.gap ? [i] : []));

/** Верные реплики пропуска: основная и accept. */
export const acceptedOf = (d: Dialog, lineIdx: number): string[] => {
  const l = d.lines[lineIdx];
  return [l.text, ...(l.gap?.accept ?? [])];
};

/** Сколько ловушек показывать в «Выборе»: вместе с верной репликой — 4 варианта. */
export const SHOWN_TRAPS = 3;

/**
 * Ловушки для «Выбора»: SHOWN_TRAPS штук, хотя бы одна на форму и одна смысловая (если такие есть),
 * остальные — случайно из оставшихся. Так варианты сбалансированы и меняются от прохождения к прохождению.
 */
export function pickTraps<T extends { sense?: true }>(traps: T[], rng: Rng = Math.random): T[] {
  if (traps.length <= SHOWN_TRAPS) return traps;
  const [form, sense] = [traps.filter((t) => !t.sense), traps.filter((t) => t.sense)].map((g) => shuffle(g, rng));
  const picked = [form.shift(), sense.shift()].filter((t): t is T => t !== undefined);
  return [...picked, ...shuffle([...form, ...sense], rng)].slice(0, SHOWN_TRAPS);
}

export function buildGapExercises(d: Dialog, mode: DialogMode = 'choose-line', rng: Rng = Math.random): GapExercise[] {
  const run = Date.now().toString(36);
  return gapLines(d).map((i) => {
    const line = d.lines[i];
    const options: GapOption[] = [
      { text: line.text, correct: true },
      ...pickTraps(line.gap!.traps, rng).map((t) => ({ text: t.text, correct: false, kind: t.kind, why: t.why, rules: t.rules })),
    ];
    return { key: `${d.id}#${i}#${mode}#${run}`, dialogId: d.id, mode, lineIdx: i, options: shuffle(options, rng) };
  });
}

const baseTags = (d: Dialog, lineIdx: number, mode: DialogMode) => [
  `module:${MODULE}`,
  `mode:${mode}`,
  `dialog:${d.id}`,
  `theme:${d.theme}`,
  `level:${d.level}`,
  `gap-who:${isUserLine(d, lineIdx) ? 'user' : 'partner'}`,
];

const trapTags = (o: GapOption) => [`trap:${o.kind}`, ...(o.rules ?? []).map((r) => `rel-rule:${r}`)];

/** Теги попытки «Выбора» (SPEC §13.4). trap:* и rel-rule:* — только у неверного ответа. */
export function gapTags(d: Dialog, lineIdx: number, chosen: GapOption, mode: DialogMode = 'choose-line'): string[] {
  return [...baseTags(d, lineIdx, mode), ...(chosen.correct ? [] : trapTags(chosen))];
}

/** Ответ в «Выборе». */
export function gradeGap(d: Dialog, ex: GapExercise, chosen: GapOption): AttemptDraft {
  return {
    module: MODULE,
    mode: 'choose-line',
    itemId: d.id,
    slot: ex.lineIdx,
    correct: chosen.correct,
    expected: d.lines[ex.lineIdx].text,
    given: chosen.text,
    ...(chosen.correct ? {} : { givenCategory: chosen.kind }),
    tags: gapTags(d, ex.lineIdx, chosen, 'choose-line'),
  };
}

/** Ловушка пропуска, с которой совпал ввод (после нормализации). */
export function trapOf(d: Dialog, lineIdx: number, given: string): GapOption | undefined {
  const g = normalize(given);
  const t = d.lines[lineIdx]?.gap?.traps.find((x) => normalize(x.text) === g);
  return t && { text: t.text, correct: false, kind: t.kind, why: t.why, rules: t.rules };
}

/** Ответ в «Вводе»: проверка как у чанков; совпал с ловушкой — её тип, иначе тип ошибки ввода. */
export function gradeTyped(d: Dialog, ex: GapExercise, given: string, hinted = false): AttemptDraft {
  const res = checkTyped(acceptedOf(d, ex.lineIdx), given);
  const trap = res.correct ? undefined : trapOf(d, ex.lineIdx, given);
  const errorKind = res.correct || trap ? undefined : res.errorKind;
  return {
    module: MODULE,
    mode: 'type-line',
    itemId: d.id,
    slot: ex.lineIdx,
    correct: res.correct,
    expected: res.expected,
    given: given.trim(),
    ...(trap ? { givenCategory: trap.kind } : errorKind ? { givenCategory: errorKind } : {}),
    ...(res.diacriticOnly ? { diacriticOnly: true } : {}),
    tags: [
      ...baseTags(d, ex.lineIdx, 'type-line'),
      ...(trap ? trapTags(trap) : []),
      ...(errorKind ? [`error-kind:${errorKind}`] : []),
      ...(hinted ? [HINTED] : []),
    ],
  };
}

/** Можно ли «Засчитать опечатку»: неверный ввод отличается от ближайшего верного ровно на один символ. */
export function canAcceptTypo(d: Dialog, a: Attempt): boolean {
  if (a.correct || a.mode !== 'type-line' || a.slot === undefined) return false;
  const g = normalize(a.given);
  return Math.min(...acceptedOf(d, a.slot).map((s) => levenshtein(g, normalize(s)))) === 1;
}

export const isTypoAccepted = (a: Attempt) => a.tags.includes(TYPO_ACCEPTED);
export const acceptTypo = (a: Attempt): Attempt =>
  isTypoAccepted(a) ? a : { ...a, tags: [...a.tags, TYPO_ACCEPTED] };
export const undoTypo = (a: Attempt): Attempt => ({ ...a, tags: a.tags.filter((t) => t !== TYPO_ACCEPTED) });

/** Ошибка для статуса и итога: неверно и не засчитано как опечатка. */
export const isMistake = (a: Attempt) => !a.correct && !isTypoAccepted(a);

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
    if (run.some(isMistake)) return 'errors';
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
