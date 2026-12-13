import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { NO_WORDS, wordSets, type WordSets } from '../../core/hardWords';
import { startOfDay } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import { chunkWords } from './hardWords';
import { chunkSrs } from './prefs';
import { chunkStates, lastAttempts, variantResults, type StateMap, type VariantResults } from './progress';

/**
 * Статусы чанков (и на начало сегодня — для «+N за сегодня»), последние ответы (для ступени),
 * по вариантам, трудные фразы — из истории. reload() — после подхода.
 */
export function useChunkProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [dayStart, setDayStart] = useState<StateMap>(new Map());
  const [last, setLast] = useState<Map<string, Attempt>>(new Map());
  const [variants, setVariants] = useState<VariantResults>(new Map());
  const [words, setWords] = useState<WordSets>(NO_WORDS);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => {
        const today = startOfDay(Date.now());
        setStates(chunkStates(all, Date.now(), chunkSrs(), chunks));
        setDayStart(
          chunkStates(
            all.filter((a) => a.ts < today),
            today,
            chunkSrs(),
            chunks,
          ),
        );
        setLast(lastAttempts(all));
        setVariants(variantResults(all));
        setWords(wordSets(chunkWords(all)));
      })
      .catch(() => setStates(new Map()))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(reload, [reload]);
  return { states, dayStart, last, variants, words, loaded, reload };
}
