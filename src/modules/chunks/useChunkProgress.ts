import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import { chunkSrs } from './prefs';
import { chunkStates, lastAttempts, variantResults, type StateMap, type VariantResults } from './progress';

/** Статусы чанков, последние ответы (для ступени) и по вариантам из истории. reload() — после подхода. */
export function useChunkProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [last, setLast] = useState<Map<string, Attempt>>(new Map());
  const [variants, setVariants] = useState<VariantResults>(new Map());
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => {
        setStates(chunkStates(all, Date.now(), chunkSrs(), chunks));
        setLast(lastAttempts(all));
        setVariants(variantResults(all));
      })
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, last, variants, loaded, reload };
}
