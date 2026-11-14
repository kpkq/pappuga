import type { Chunk, Topic } from '../types';
import topicsJson from './topics.json';

export const topics = [...(topicsJson as Topic[])].sort((a, b) => a.order - b.order);
export const topicsById = new Map(topics.map((t) => [t.id, t]));

const chunkFiles = import.meta.glob<Chunk[]>('./chunks/*.json', { eager: true, import: 'default' });

export const chunks: Chunk[] = Object.values(chunkFiles).flat();
export const chunksById = new Map(chunks.map((c) => [c.id, c]));
