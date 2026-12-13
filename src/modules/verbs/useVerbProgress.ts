import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { NO_WORDS, wordSets, type WordSets } from '../../core/hardWords';
import { startOfDay } from '../../core/srs';
import { verbStates, type StateMap } from './exercises';
import { verbWords } from './hardWords';

/** Статусы клеток, трудные и недавно трудные глаголы из истории ответов. reload() — после подхода. */
export function useVerbProgress() {
  const [states, setStates] = useState<StateMap>(new Map());
  const [words, setWords] = useState<WordSets>(NO_WORDS);
  // статусы на начало сегодня — для «+N за сегодня» в полосках прогресса
  const [dayStart, setDayStart] = useState<StateMap>(new Map());
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(() => {
    attemptStore
      .all()
      .then((all) => {
        const today = startOfDay(Date.now());
        setStates(verbStates(all));
        setDayStart(verbStates(all.filter((a) => a.ts < today), today));
        setWords(wordSets(verbWords(all)));
      })
      .catch(() => {
        setStates(new Map());
        setDayStart(new Map());
        setWords(NO_WORDS);
      })
      .finally(() => setLoaded(true));
  }, []);
  useEffect(reload, [reload]);
  return { states, dayStart, words, loaded, reload };
}
