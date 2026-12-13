import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import type { StateMap } from './exercises';
import { hardMap, hardWords, type HardMap } from './hardWords';
import { caseStates } from './prefs';

/** Статусы заданий и трудные слова из истории ответов. reload() — после подхода. */
export function useProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [hard, setHard] = useState<HardMap>(new Map());
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => {
        setStates(caseStates(all));
        setHard(hardMap(hardWords(all)));
      })
      .catch(() => {
        setStates(new Map());
        setHard(new Map());
      })
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, hard, loaded, reload };
}
