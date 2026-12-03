// Модуль «Диалоги» — модель данных (SPEC §13.2)
import type { Level } from '../chunks/types';

export type { Level };

/** Какую ошибку изображает ловушка — идёт в givenCategory и тег trap:* */
export type TrapKind =
  | 'case' // не тот падеж
  | 'prep' // не тот предлог / лишний / пропущен
  | 'calque' // калька с русского
  | 'register' // не то обращение: ty ↔ Pan/Pani
  | 'aspect' // не тот вид глагола
  | 'agreement' // род / число / согласование
  | 'false-friend' // ложный друг переводчика
  | 'pragmatics'; // грамматически верно, но не к месту

export const TRAP_KINDS: TrapKind[] = [
  'case',
  'prep',
  'calque',
  'register',
  'aspect',
  'agreement',
  'false-friend',
  'pragmatics',
];

export type Speaker = 'A' | 'B';

export interface DialogRole {
  name: string;
  /** Роль пользователя — ровно у одной из двух */
  user?: true;
}

export interface DialogTrap {
  text: string;
  kind: TrapKind;
  /** Почему неверно — по-русски, показывается после ответа */
  why: string;
  /** id правил модуля «Падежи» (для case / prep) */
  rules?: string[];
  /**
   * Смысловая ловушка: дословный перевод с русского или ложный друг — по-русски звучит
   * естественно, по-польски значит другое или бессмысленно. Без флага — ловушка на форму
   * (окончание, падеж, предлог, вид, обращение…).
   */
  sense?: true;
}

export interface DialogGap {
  /** Задание по-русски: что сказать по смыслу (не перевод) — SPEC §13.2 */
  task: string;
  /**
   * Ровно 5: 3 на форму и 2 смысловые (sense). В «Выборе» показываются 3 из них —
   * хотя бы одна каждого вида — плюс верная реплика, всего 4 варианта.
   */
  traps: DialogTrap[];
  /** Другие верные реплики для режима «Ввод» */
  accept?: string[];
}

export interface DialogLine {
  who: Speaker;
  /** Польская реплика; у пропуска — верный вариант */
  text: string;
  ru: string;
  gap?: DialogGap;
  /** id чанков, которые есть в реплике (SPEC §13.5) */
  chunks?: string[];
}

export interface Dialog {
  /** Не менять: на id держится история */
  id: string;
  /** id группы тем чанков или темы без группы (SPEC §13.1) */
  theme: string;
  title: string;
  setting?: string;
  level: Level;
  roles: Record<Speaker, DialogRole>;
  lines: DialogLine[];
}
