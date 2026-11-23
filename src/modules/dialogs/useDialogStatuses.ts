import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { dialogs } from './data';
import { dialogStatuses, type DialogStatus } from './play';

/** Статусы диалогов из истории попыток. reload() — после прохождения. */
export function useDialogStatuses() {
  const [statuses, setStatuses] = useState<Map<string, DialogStatus>>(new Map());
  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => setStatuses(dialogStatuses(dialogs, all)))
      .catch(() => setStatuses(new Map()));
  }, []);
  useEffect(reload, [reload]);
  return { statuses, reload };
}
