import { useCallback, useEffect, useState } from 'react';
import { attemptStore } from '../../core/attempts/store';
import { NO_WORDS, wordSets, type WordSets } from '../../core/hardWords';
import { startOfDay } from '../../core/srs';
import type { StateMap } from './exercises';
import { caseWords } from './hardWords';
import { caseStates } from './prefs';

/** Статусы заданий, трудные и недавно трудные слова из истории ответов. reload() — после подхода. */
export function useProgress() {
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
        setStates(caseStates(all));
        setDayStart(caseStates(all.filter((a) => a.ts < today), today));
        setWords(wordSets(caseWords(all)));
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
