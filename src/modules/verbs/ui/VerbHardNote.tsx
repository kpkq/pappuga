import { useMemo } from 'react';
import type { WordSets } from '../../../core/hardWords';
import { HardDoneNote } from '../../../ui/HardWordsCard';
import { verbs } from '../data';
import { hardVerbsAvailable, hardVerbsElsewhere, type StateMap, type VerbSettings } from '../exercises';
import { MODE_INFO } from '../labels';

/**
 * Плашка «трудные глаголы на сегодня прорешаны — дальше второй круг» и подсказка про невыбранные режимы
 * (SPEC §8). Одна и та же в форме подхода и в итоге подхода «Трудные слова».
 */
export function VerbHardNote({ settings, states, words }: { settings: VerbSettings; states: StateMap; words: WordSets }) {
  const { hard, elsewhere } = useMemo(
    () => ({
      hard: hardVerbsAvailable(verbs, settings, states, words),
      elsewhere: hardVerbsElsewhere(verbs, settings, states, words).map((e) => ({
        title: MODE_INFO[e.mode].title,
        words: e.words,
      })),
    }),
    [settings, states, words],
  );
  return (
    <HardDoneNote
      total={hard.total}
      left={hard.left}
      elsewhere={elsewhere}
      noun={{ ru: 'трудные глаголы', pl: 'trudne czasowniki' }}
      nounGen={{ ru: 'трудных глаголов', pl: 'trudnych czasowników' }}
    />
  );
}
