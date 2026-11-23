import { groups, topics } from '../../chunks/data';
import { mainThemes } from '../themes';
import type { Dialog } from '../types';

/** Все главные темы (группы и темы без группы), по порядку сетки чанков (SPEC §13.1) */
export const themes = mainThemes(topics, groups);
export const themesById = new Map(themes.map((t) => [t.id, t]));

const dialogFiles = import.meta.glob<Dialog[]>('./dialogs/*.json', { eager: true, import: 'default' });

const themeOrder = new Map(themes.map((t, i) => [t.id, i]));
/** Все диалоги по порядку тем, внутри темы — по id */
export const dialogs: Dialog[] = Object.values(dialogFiles)
  .flat()
  .sort((a, b) => (themeOrder.get(a.theme) ?? 0) - (themeOrder.get(b.theme) ?? 0) || a.id.localeCompare(b.id));
export const dialogsById = new Map(dialogs.map((d) => [d.id, d]));
/** Темы, в которых есть диалоги */
export const themesWithDialogs = themes.filter((t) => dialogs.some((d) => d.theme === t.id));
export const dialogsOfTheme = (themeId: string) => dialogs.filter((d) => d.theme === themeId);
