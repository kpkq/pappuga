import { prefsStore } from '../../core/prefs';
import { sessionStore } from '../../core/session/persist';
import { dialogsById } from './data';
import type { GapExercise } from './play';

const store = sessionStore<GapExercise>('plapp.dialogs.activeSession');

/** Незаконченный диалог (SPEC §13.3). Диалог, которого больше нет или у которого поменялись пропуски, сбрасывается. */
export const dialogSession = {
  ...store,
  load() {
    const s = store.load();
    if (!s || !s.exercises.length) return null;
    const d = dialogsById.get(s.exercises[0].dialogId);
    if (!d || s.exercises.some((e) => !d.lines[e.lineIdx]?.gap)) {
      store.clear();
      return null;
    }
    return s;
  },
};

export interface DialogPrefs {
  /** Показывать переводы всех реплик сразу */
  showRu: boolean;
}

export const dialogPrefs = prefsStore<DialogPrefs>('plapp.dialogs.prefs', { showRu: false });
