import { topicEntries } from '../chunks/groups';
import type { Topic, TopicGroup } from '../chunks/types';

/** Главная тема диалогов: группа тем чанков или тема без группы (SPEC §13.1). */
export interface DialogTheme {
  id: string;
  title: string;
}

/** Главные темы по порядку сетки чанков. topics — уже отсортированы по order. */
export function mainThemes(topics: Topic[], groups: TopicGroup[]): DialogTheme[] {
  return topicEntries(topics, groups).map((e) =>
    e.kind === 'group' ? { id: e.group.id, title: e.group.title } : { id: e.topic.id, title: e.topic.title },
  );
}
