import { groups, topics } from '../../chunks/data';
import { mainThemes } from '../themes';
import type { Dialog } from '../types';

/** Все главные темы (группы и темы без группы), по порядку сетки чанков (SPEC §13.1) */
export const themes = mainThemes(topics, groups);

const dialogFiles = import.meta.glob<Dialog[]>('./dialogs/*.json', { eager: true, import: 'default' });

export const dialogs: Dialog[] = Object.values(dialogFiles).flat();
export const dialogsById = new Map(dialogs.map((d) => [d.id, d]));
/** Темы, в которых есть диалоги */
export const themesWithDialogs = themes.filter((t) => dialogs.some((d) => d.theme === t.id));
