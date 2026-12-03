import type { Attempt } from '../../core/types';
import { localized } from '../../core/i18n';

/**
 * Прогресс по заданиям считается раздельно для двух навыков:
 * узнавание (выбрать из вариантов) и воспроизведение (написать самому).
 * Предложение, выученное в «Выбери форму», в «Впиши форму» остаётся новым.
 */
export type Skill = 'recognition' | 'production';

export const skillOfMode = (mode: string): Skill =>
  mode === 'choose-form' || mode === 'choose-case' || mode === 'mixed' ? 'recognition' : 'production';

export const SKILL_LABELS: Record<Skill, string> = localized({
  recognition: { ru: 'выбор', pl: 'wybór' },
  production: { ru: 'ввод', pl: 'wpisywanie' },
});

/** Ключ задания для статусов: навык + id предложения/лексемы + номер слота. */
export const itemKey = (skill: Skill, itemId: string, slot?: number) => `${skill}|${itemId}|${slot ?? ''}`;

export const attemptKey = (a: Attempt): string | null =>
  a.module === 'cases' ? itemKey(skillOfMode(a.mode), a.itemId, a.slot) : null;
