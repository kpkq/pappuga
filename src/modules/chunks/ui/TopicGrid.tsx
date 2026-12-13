import { useState } from 'react';
import { ProgressBar } from '../../../ui/ProgressBar';
import { startOfDay } from '../../../core/srs';
import { chunks, topicGrid } from '../data';
import { titleInGroup } from '../groups';
import { phrases, topicsCount } from '../labels';
import { progressCounts, type StateMap } from '../progress';
import type { Topic, TopicGroup } from '../types';
import { t } from '../../../core/i18n';

type Check = 'on' | 'off' | 'some';

interface Common {
  states: StateMap;
  /** Статусы на начало сегодня — для «+N за сегодня» */
  dayStart?: StateMap;
  known: ReadonlySet<string>;
  /** Есть — карточки выбираются (настройка подхода) */
  selected?: string[];
  onChange?: (topicIds: string[]) => void;
  onTrain: (topicIds: string[]) => void;
}

const chunkIds = (topicIds: string[]) => chunks.filter((c) => topicIds.includes(c.topic)).map((c) => c.id);

/**
 * Сетка тем с прогрессом (SPEC §12.1). Близкие темы собраны в группу: одна карточка с общей полоской,
 * раскрывается стрелкой. С selected/onChange — темы и группы выбираются галочкой (настройка подхода);
 * onTrain — кнопка «Тренировать» у каждой темы и группы.
 */
export function TopicGrid({
  states,
  dayStart,
  known,
  selected,
  onChange,
  onTrain,
}: {
  states: StateMap;
  dayStart?: StateMap;
  /** Отмеченные «Уже знаю» — в полоске как выученные */
  known: ReadonlySet<string>;
  selected?: string[];
  onChange?: (topicIds: string[]) => void;
  onTrain: (topicIds: string[]) => void;
}) {
  const common: Common = { states, dayStart, known, selected, onChange, onTrain };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {topicGrid.map((e) =>
        e.kind === 'topic' ? (
          <TopicCard key={e.topic.id} topic={e.topic} {...common} />
        ) : (
          <GroupCard key={e.group.id} group={e.group} topics={e.topics} {...common} />
        ),
      )}
    </div>
  );
}

function TopicCard({ topic, title, nested, ...c }: Common & { topic: Topic; title?: string; nested?: boolean }) {
  const on = c.selected?.includes(topic.id) ?? false;
  const toggle = () =>
    c.onChange?.(on ? c.selected!.filter((id) => id !== topic.id) : [...(c.selected ?? []), topic.id]);
  return (
    <Card
      title={title ?? topic.title}
      check={c.onChange ? (on ? 'on' : 'off') : undefined}
      onCheck={toggle}
      topicIds={[topic.id]}
      highlight={on}
      nested={nested}
      {...c}
    />
  );
}

function GroupCard({ group, topics, ...c }: Common & { group: TopicGroup; topics: Topic[] }) {
  const ids = topics.map((t) => t.id);
  const picked = ids.filter((id) => c.selected?.includes(id)).length;
  const check: Check = picked === 0 ? 'off' : picked === ids.length ? 'on' : 'some';
  // Выбрана часть подтем — сразу видно, какая
  const [open, setOpen] = useState(check === 'some');
  const toggle = () => {
    const rest = (c.selected ?? []).filter((id) => !ids.includes(id));
    c.onChange?.(check === 'on' ? rest : [...rest, ...ids]);
  };
  return (
    <div className={open ? 'sm:col-span-2' : ''}>
      <Card
        title={group.title}
        subtitle={topicsCount(topics.length)}
        check={c.onChange ? check : undefined}
        onCheck={toggle}
        topicIds={ids}
        highlight={check !== 'off'}
        expand={{ open, toggle: () => setOpen((o) => !o) }}
        {...c}
      >
        {open && (
          <div className="grid gap-2 pl-7 sm:grid-cols-2">
            {topics.map((t) => (
              <TopicCard key={t.id} topic={t} title={titleInGroup(t, group)} nested {...c} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Card({
  title,
  subtitle,
  check,
  onCheck,
  topicIds,
  highlight,
  nested,
  expand,
  children,
  states,
  dayStart,
  known,
  onTrain,
}: Common & {
  title: string;
  subtitle?: string;
  check?: Check;
  onCheck: () => void;
  topicIds: string[];
  highlight: boolean;
  nested?: boolean;
  expand?: { open: boolean; toggle: () => void };
  children?: React.ReactNode;
}) {
  const ids = chunkIds(topicIds);
  const counts = progressCounts(ids, states, known);
  const before = dayStart && progressCounts(ids, dayStart, known, startOfDay(Date.now()));
  const label = (
    <span className="font-medium">
      {title}
      {subtitle && <span className="font-normal text-slate-500"> · {subtitle}</span>}
    </span>
  );
  return (
    <div
      className={`space-y-3 rounded-xl border transition ${nested ? 'p-3' : 'p-4'} ${
        highlight ? 'border-brand-600 bg-brand-50' : `border-slate-200 ${nested ? 'bg-slate-50' : 'bg-white'}`
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2">
          {expand && (
            <button
              onClick={expand.toggle}
              aria-expanded={expand.open}
              aria-label={
                expand.open
                  ? t({ ru: `Свернуть «${title}»`, pl: `Zwiń „${title}”` })
                  : t({ ru: `Раскрыть «${title}»`, pl: `Rozwiń „${title}”` })
              }
              className="-ml-1 flex size-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <span className={`inline-block transition-transform ${expand.open ? 'rotate-90' : ''}`}>▸</span>
            </button>
          )}
          {check ? (
            <button
              role="checkbox"
              aria-checked={check === 'some' ? 'mixed' : check === 'on'}
              onClick={onCheck}
              className="flex items-center gap-2 text-left"
            >
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded border text-xs ${
                  check === 'off' ? 'border-slate-300 bg-white' : 'border-brand-600 bg-brand-600 text-white'
                }`}
              >
                {check === 'on' ? '✓' : check === 'some' ? '–' : ''}
              </span>
              {label}
            </button>
          ) : expand ? (
            <button onClick={expand.toggle} className="text-left">
              {label}
            </button>
          ) : (
            label
          )}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-xs text-slate-500">{phrases(ids.length)}</span>
          <button
            onClick={() => onTrain(topicIds)}
            disabled={!ids.length}
            className="rounded-lg bg-brand-600 px-3 py-1 text-sm font-medium text-white hover:bg-brand-700 disabled:bg-slate-300"
          >
            {t({ ru: 'Тренировать', pl: 'Ćwicz' })}
          </button>
        </span>
      </div>
      <ProgressBar counts={counts} before={before} />
      {children}
    </div>
  );
}
