import { skillOfMode } from './progress';
import type { Chunk, ChunkMode } from './types';

/** Теги попытки (SPEC §12.5). Связь с падежами — rel-rule:*, чтобы не смешивать со статистикой падежей. */
export function chunkTags(chunk: Chunk, mode: ChunkMode): string[] {
  return [
    'module:chunks',
    `mode:${mode}`,
    `topic:${chunk.topic}`,
    `chunk-type:${chunk.type}`,
    `level:${chunk.level}`,
    `skill:${skillOfMode(mode)}`,
    ...(chunk.l1Trap ? ['l1-trap'] : []),
    ...(chunk.rules ?? []).map((r) => `rel-rule:${r}`),
  ];
}

export const SELF_ACCEPTED = 'self-accepted';
/** Ответ дан с подсказкой-лампочкой (SPEC §12.4a) */
export const HINTED = 'hinted';
