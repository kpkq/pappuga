import { useMemo } from 'react';
import { ProgressBar } from '../../../ui/ProgressBar';
import { chunks } from '../data';
import {
  candidates,
  countAvailable,
  MODE_INFO,
  POOL_CHOICES,
  type ChunkSettings,
  type PoolChoice,
} from '../exercises';
import { TYPE_LABELS } from '../labels';
import { LADDER, progressCounts, type StateMap } from '../progress';
import { CHUNK_TYPES, LEVELS, type ChunkMode } from '../types';
import { TopicGrid } from './TopicGrid';

const COUNTS = [10, 20, 30];

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ChunkSetupForm({
  settings,
  states,
  onChange,
  onStart,
  onTrainTopic,
}: {
  settings: ChunkSettings;
  states: StateMap;
  onChange: (s: ChunkSettings) => void;
  onStart: () => void;
  onTrainTopic: (topicId: string) => void;
}) {
  const set = (patch: Partial<ChunkSettings>) => onChange({ ...settings, ...patch });
  const levelsInData = useMemo(() => LEVELS.filter((l) => chunks.some((c) => c.level === l)), []);
  const typesInData = useMemo(() => CHUNK_TYPES.filter((t) => chunks.some((c) => c.type === t)), []);

  const scope = candidates(chunks, settings);
  const counts = progressCounts(
    scope.map((c) => c.id),
    states,
  );
  const poolCount = (p: PoolChoice) => countAvailable(chunks, { ...settings, pool: p }, states);
  const available = poolCount(settings.pool);

  const toggleStage = (m: ChunkMode) => {
    const next = toggle(settings.stages, m);
    if (next.length) set({ auto: false, stages: LADDER.filter((x) => next.includes(x)) });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Новый подход</h1>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-500">
            Темы <span className="font-normal">(ничего не выбрано — все)</span>
          </h2>
          {settings.topics.length > 0 && (
            <button onClick={() => set({ topics: [] })} className="text-sm text-brand-700 hover:underline">
              Сбросить
            </button>
          )}
        </div>
        <TopicGrid
          states={states}
          selected={settings.topics}
          onToggle={(id) => set({ topics: toggle(settings.topics, id) })}
          onTrain={onTrainTopic}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Ступени</h2>
        <div className="grid gap-2 sm:grid-cols-4">
          <StageCard
            title="Авто"
            hint="Каждая фраза на своей ступени: верно → выше, ошибка → ниже"
            on={settings.auto}
            onClick={() => set({ auto: true })}
          />
          {LADDER.map((m) => (
            <StageCard
              key={m}
              title={MODE_INFO[m].title}
              hint={MODE_INFO[m].hint}
              on={!settings.auto && settings.stages.includes(m)}
              onClick={() => (settings.auto ? set({ auto: false, stages: [m] }) : toggleStage(m))}
            />
          ))}
        </div>
        <p className="text-xs text-slate-500">Новые фразы всегда начинаются с карточки знакомства.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Количество вопросов</h2>
        <div className="flex gap-2">
          {COUNTS.map((n) => (
            <button key={n} className={chip(settings.count === n)} onClick={() => set({ count: n })}>
              {n}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-medium text-slate-500">Какие фразы</h2>
        <div className="flex flex-wrap gap-2">
          {POOL_CHOICES.map((p) => (
            <button key={p.id} title={p.hint} className={chip(settings.pool === p.id)} onClick={() => set({ pool: p.id })}>
              {p.title} <span className="opacity-70">{poolCount(p.id)}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{POOL_CHOICES.find((p) => p.id === settings.pool)?.hint}</p>
        <ProgressBar counts={counts} />
      </section>

      <section className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">Тип</h2>
          <div className="flex flex-wrap gap-2">
            {typesInData.map((t) => (
              <button key={t} className={chip(settings.types.includes(t))} onClick={() => set({ types: toggle(settings.types, t) })}>
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">Уровень</h2>
          <div className="flex flex-wrap gap-2">
            {levelsInData.map((l) => (
              <button key={l} className={chip(settings.levels.includes(l))} onClick={() => set({ levels: toggle(settings.levels, l) })}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button
          onClick={onStart}
          disabled={available === 0}
          className="rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Начать
        </button>
        <span className="text-sm text-slate-500">
          {available === 0
            ? 'Нет фраз под эти фильтры'
            : `Доступно фраз: ${available}${available < settings.count ? ` — подход будет из ${available}` : ''}`}
        </span>
      </div>
    </div>
  );
}

function StageCard({ title, hint, on, onClick }: { title: string; hint: string; on: boolean; onClick: () => void }) {
  return (
    <button
      role="checkbox"
      aria-checked={on}
      onClick={onClick}
      className={`flex gap-3 rounded-lg border p-3 text-left transition ${
        on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <span
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border text-xs ${
          on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'
        }`}
      >
        {on && '✓'}
      </span>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-slate-500">{hint}</span>
      </span>
    </button>
  );
}
