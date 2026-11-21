import { topicEntries } from '../groups';
import type { Chunk, Topic, TopicGroup } from '../types';
import groupsJson from './groups.json';
import topicsJson from './topics.json';

export const topics = [...(topicsJson as Topic[])].sort((a, b) => a.order - b.order);
export const topicsById = new Map(topics.map((t) => [t.id, t]));
export const groups = groupsJson as TopicGroup[];
/** Сетка тем: отдельные темы и группы, по порядку (SPEC §12.1) */
export const topicGrid = topicEntries(topics, groups);

const chunkFiles = import.meta.glob<Chunk[]>('./chunks/*.json', { eager: true, import: 'default' });

export const chunks: Chunk[] = Object.values(chunkFiles).flat();
export const chunksById = new Map(chunks.map((c) => [c.id, c]));
