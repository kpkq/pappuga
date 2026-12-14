import { useMemo } from 'react';
import type { WordSets } from '../../../core/hardWords';
import { HardDoneNote } from '../../../ui/HardWordsCard';
import { bank } from '../data';
import { CASES_MODES, hardWordsAvailable, hardWordsElsewhere, type CasesMode, type SessionSettings } from '../exercises';

/**
 * Плашка «трудные слова на сегодня прорешаны — дальше второй круг» и подсказка про невыбранные режимы
 * (SPEC §8). Одна и та же в форме подхода и в итоге подхода «Трудные слова». visible — режимы, видимые в настройках.
 */
export function CasesHardNote({
  settings,
  words,
  visible,
}: {
  settings: SessionSettings;
  words: WordSets;
  visible: CasesMode[];
}) {
  const { hard, elsewhere } = useMemo(
    () => ({
      hard: hardWordsAvailable(bank, settings, words),
      elsewhere: hardWordsElsewhere(bank, settings, words, visible).map((e) => ({
        title: CASES_MODES.find((m) => m.id === e.mode)!.title,
        words: e.words,
      })),
    }),
    [settings, words, visible],
  );
  return <HardDoneNote total={hard.total} left={hard.left} elsewhere={elsewhere} />;
}
