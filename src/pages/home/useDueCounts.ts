import { useMemo } from 'react';
import type { ModuleId } from '../../modules/registry';
import { bank } from '../../modules/cases/data';
import { DEFAULT_SETTINGS, poolCounts } from '../../modules/cases/exercises';
import { useProgress } from '../../modules/cases/useProgress';
import { chunks } from '../../modules/chunks/data';
import { useKnownMarks } from '../../modules/chunks/knownMarks';
import { progressCounts as chunkCounts } from '../../modules/chunks/progress';
import { useChunkProgress } from '../../modules/chunks/useChunkProgress';
import { verbs } from '../../modules/verbs/data';
import { progressCounts as verbCounts } from '../../modules/verbs/exercises';
import { loadVerbSettings } from '../../modules/verbs/settings';
import { useVerbProgress } from '../../modules/verbs/useVerbProgress';

const ALL_CHUNK_IDS = chunks.map((c) => c.id);

/**
 * «На повторение» для значка на карточке модуля (SPEC §17): ошибки + подошёл срок —
 * тем же расчётом, что полоска в форме подхода. У диалогов повторений нет.
 */
export function useDueCounts(): Partial<Record<ModuleId, number>> {
  const { states: caseStates } = useProgress();
  const { states: chunkStates } = useChunkProgress();
  const { known } = useKnownMarks();
  const { states: verbStates } = useVerbProgress();

  const cases = useMemo(() => {
    const rec = poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['choose-form'] }, caseStates);
    const prod = poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'] }, caseStates);
    return rec.errors + rec.due + prod.errors + prod.due;
  }, [caseStates]);
  const chunkDue = useMemo(() => {
    const c = chunkCounts(ALL_CHUNK_IDS, chunkStates, known);
    return c.errors + c.due;
  }, [chunkStates, known]);
  const verbDue = useMemo(() => {
    const c = verbCounts(verbs, loadVerbSettings(), verbStates);
    return c.errors + c.due;
  }, [verbStates]);

  return { cases, chunks: chunkDue, verbs: verbDue };
}
