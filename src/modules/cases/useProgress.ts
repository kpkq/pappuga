import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { computeStates } from '../../core/srs';
import type { StateMap } from './exercises';
import { attemptKey } from './progress';

/** Статусы заданий из истории ответов. reload() — после подхода. */
export function useProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => setStates(computeStates(all, attemptKey)))
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, loaded, reload };
}
