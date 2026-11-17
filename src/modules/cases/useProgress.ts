import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import type { StateMap } from './exercises';
import { caseStates } from './prefs';

/** Статусы заданий из истории ответов. reload() — после подхода. */
export function useProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => setStates(caseStates(all)))
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, loaded, reload };
}
