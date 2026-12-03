import { prefsStore } from '../../core/prefs';
import { sessionStore } from '../../core/session/persist';
import { dialogsById } from './data';
import { DIALOG_MODES, type DialogMode, type GapExercise } from './play';

const store = sessionStore<GapExercise>('plapp.dialogs.activeSession');

/** Незаконченный диалог (SPEC §13.3). Диалог, которого больше нет или у которого поменялись пропуски, сбрасывается. */
export const dialogSession = {
  ...store,
  load() {
    const s = store.load();
    if (!s || !s.exercises.length) return null;
    const d = dialogsById.get(s.exercises[0].dialogId);
    // сохранено до появления режимов (нет mode) или пропуски в диалоге поменялись — не продолжаем
    if (!d || s.exercises.some((e) => !e.mode || !d.lines[e.lineIdx]?.gap)) {
      store.clear();
      return null;
    }
    return s;
  },
};

export interface DialogPrefs {
  /** Показывать переводы всех реплик сразу */
  showRu: boolean;
  /** Режим: «Выбор» из 4 или «Ввод» (SPEC §13) */
  mode: DialogMode;
}

export const dialogPrefs = prefsStore<DialogPrefs>('plapp.dialogs.prefs', { showRu: false, mode: 'choose-line' }, (p) => ({
  ...p,
  mode: DIALOG_MODES.some((m) => m.id === p.mode) ? p.mode : 'choose-line',
}));
