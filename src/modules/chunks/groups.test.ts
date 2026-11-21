import { describe, expect, it } from 'vitest';
import { titleInGroup, topicEntries } from './groups';
import type { Topic } from './types';
import { validateTopics } from './validate';

const t = (id: string, order: number, group?: string, title = id): Topic => ({ id, title, order, group });
const clothing = { id: 'clothing', title: 'Одежда' };

describe('topicEntries', () => {
  it('puts a group in place of its first topic, keeps the rest', () => {
    const entries = topicEntries([t('a', 1), t('b', 2, 'clothing'), t('c', 3), t('d', 4, 'clothing')], [clothing]);
    expect(entries.map((e) => (e.kind === 'topic' ? e.topic.id : `${e.group.id}:${e.topics.map((x) => x.id)}`))).toEqual([
      'a',
      'clothing:b,d',
      'c',
    ]);
  });
  it('shows a topic with an unknown group as a plain topic', () => {
    expect(topicEntries([t('a', 1, 'nope')], [clothing])[0].kind).toBe('topic');
  });
});

describe('titleInGroup', () => {
  it('drops the group prefix', () => {
    expect(titleInGroup(t('x', 1, 'clothing', 'Одежда: выбор и покупка'), clothing)).toBe('Выбор и покупка');
    expect(titleInGroup(t('x', 1, 'clothing', 'Обувь'), clothing)).toBe('Обувь');
  });
});

describe('validateTopics with groups', () => {
  it('checks group references', () => {
    expect(validateTopics([t('a', 1, 'clothing')], [clothing]).errors).toEqual([]);
    expect(validateTopics([t('a', 1, 'nope')], [clothing]).errors.join()).toMatch(/неизвестная группа/);
    expect(validateTopics([t('a', 1)], [clothing]).errors.join()).toMatch(/нет ни одной темы/);
    expect(validateTopics([t('a', 1, 'clothing')], [clothing, clothing]).errors.join()).toMatch(/повтор id/);
  });
});
