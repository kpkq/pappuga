import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { computeStates } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { attemptKey, lastAttempts, type StateMap } from './progress';

/** Статусы чанков и последние ответы (для ступени) из истории. reload() — после подхода. */
export function useChunkProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [last, setLast] = useState<Map<string, Attempt>>(new Map());
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => {
        setStates(computeStates(all, attemptKey));
        setLast(lastAttempts(all));
      })
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, last, loaded, reload };
}
