import type { Tag } from '../../core/types';
import type { Slot } from './types';

/** Теги слота для статистики (см. SPEC §3). */
export function slotTags(slot: Slot): Tag[] {
  const tags: Tag[] = [
    'module:cases',
    `case:${slot.case}`,
    `number:${slot.number}`,
    `gender:${slot.gender}`,
    `pos:${slot.pos}`,
    `trigger:${slot.trigger.type}`,
    `rule:${slot.rule}`,
    `lemma:${slot.lemma}`,
  ];
  if (slot.trigger.word) tags.push(`trigger-word:${slot.trigger.word}`);
  if (slot.exception) tags.push('exception');
  if (slot.tags) tags.push(...slot.tags);
  return tags;
}
