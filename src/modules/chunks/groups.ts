import type { Topic, TopicGroup } from './types';

/** Элемент сетки тем: отдельная тема или группа тем (SPEC §12.1). */
export type TopicEntry =
  | { kind: 'topic'; topic: Topic }
  | { kind: 'group'; group: TopicGroup; topics: Topic[] };

/** Сетка тем по порядку: группа встаёт на место своей первой темы. topics — уже отсортированы по order. */
export function topicEntries(topics: Topic[], groups: TopicGroup[]): TopicEntry[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const entries: TopicEntry[] = [];
  const placed = new Map<string, Topic[]>();
  for (const t of topics) {
    const g = t.group ? byId.get(t.group) : undefined;
    if (!g) {
      entries.push({ kind: 'topic', topic: t });
      continue;
    }
    const members = placed.get(g.id);
    if (members) members.push(t);
    else {
      const list = [t];
      placed.set(g.id, list);
      entries.push({ kind: 'group', group: g, topics: list });
    }
  }
  return entries;
}

/** Название темы внутри группы: без префикса «Одежда: », если он есть. */
export function titleInGroup(topic: Topic, group: TopicGroup): string {
  const prefix = `${group.title}:`;
  if (!topic.title.startsWith(prefix)) return topic.title;
  const rest = topic.title.slice(prefix.length).trim();
  return rest ? rest[0].toUpperCase() + rest.slice(1) : topic.title;
}
