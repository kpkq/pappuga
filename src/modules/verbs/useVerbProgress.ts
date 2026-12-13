import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { verbStates, type StateMap } from './exercises';

/** Статусы клеток из истории ответов. reload() — после подхода. */
export function useVerbProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => setStates(verbStates(all)))
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);
  useEffect(reload, [reload]);
  return { states, loaded, reload };
}
