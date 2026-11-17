import { useMemo, useState } from 'react';
import { ProgressBar } from '../../../ui/ProgressBar';
import { chunks, topicsById } from '../data';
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
import { CHUNK_TYPES, LEVELS, type Chunk, type ChunkMode } from '../types';
import { chunkPrefs, chunkSmart } from '../prefs';
import { TopicGrid } from './TopicGrid';

const countChoices = () => chunkPrefs.load().counts;

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ChunkSetupForm({
  settings,
  states,
  known,
  onUnmarkKnown,
  onUnmarkAllKnown,
  onChange,
  onStart,
  onTrainTopic,
}: {
  settings: ChunkSettings;
  states: StateMap;
  known: ReadonlySet<string>;
  onUnmarkKnown: (chunkId: string) => void;
  onUnmarkAllKnown: () => void;
  onChange: (s: ChunkSettings) => void;
  onStart: () => void;
  onTrainTopic: (topicId: string) => void;
}) {
  const set = (patch: Partial<ChunkSettings>) => onChange({ ...settings, ...patch });
  const levelsInData = useMemo(() => LEVELS.filter((l) => chunks.some((c) => c.level === l)), []);
  const typesInData = useMemo(() => CHUNK_TYPES.filter((t) => chunks.some((c) => c.type === t)), []);

  // полоска — по всем фразам под фильтрами, включая отмеченные «Уже знаю» (они считаются выученными)
  const scope = candidates(chunks, settings);
  const counts = progressCounts(
    scope.map((c) => c.id),
    states,
    known,
  );
  const poolCount = (p: PoolChoice) => countAvailable(chunks, { ...settings, pool: p }, states, known);
  const hidden = chunks.filter((c) => known.has(c.id));
  const available = poolCount(settings.pool);

  // вручную «Знакомство» и ступени выбираются независимо; пустым выбор быть не может
  const manual = !settings.auto;
  const toggleStage = (m: ChunkMode) => {
    if (!manual) return set({ auto: false, cards: false, stages: [m] });
    const next = toggle(settings.stages, m);
    if (next.length || settings.cards) set({ stages: LADDER.filter((x) => next.includes(x)) });
  };
  const toggleCards = () => {
    if (!manual) return set({ auto: false, cards: true, stages: [] });
    if (!settings.cards || settings.stages.length) set({ cards: !settings.cards });
  };
  const cardsOnly = manual && settings.cards && !settings.stages.length;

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
          known={known}
          selected={settings.topics}
          onToggle={(id) => set({ topics: toggle(settings.topics, id) })}
          onTrain={onTrainTopic}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Ступени</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StageCard
            title="Авто"
            hint="Каждая фраза на своей ступени: верно → выше, ошибка → ниже"
            on={settings.auto}
            onClick={() => set({ auto: true, cards: false, stages: settings.stages.length ? settings.stages : [...LADDER] })}
          />
          <StageCard
            title="Знакомство"
            hint="Соедини польские фразы с переводом. Без статистики"
            on={manual && settings.cards}
            onClick={toggleCards}
          />
          {LADDER.map((m) => (
            <StageCard
              key={m}
              title={MODE_INFO[m].title}
              hint={MODE_INFO[m].hint}
              on={manual && settings.stages.includes(m)}
              onClick={() => toggleStage(m)}
            />
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {settings.auto
            ? 'Новые фразы подхода сначала соединяешь с переводом, потом идут задания.'
            : settings.cards && !cardsOnly
              ? 'Сначала соединяешь все фразы подхода с переводом, потом идут задания выбранных ступеней.'
              : 'Запускается только выбранное. Ступени можно сочетать, в том числе со «Знакомством».'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">{cardsOnly ? 'Количество фраз' : 'Количество вопросов'}</h2>
        <div className="flex gap-2">
          {countChoices().map((n) => (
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
        {settings.pool === 'smart' && <NewLimitNote left={chunkSmart(states).newLeft} />}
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

      {hidden.length > 0 && <HiddenList hidden={hidden} onUnmark={onUnmarkKnown} onUnmarkAll={onUnmarkAllKnown} />}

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

/** «Скрыто как выученное»: список с «Вернуть» у каждой фразы и «Вернуть все» с подтверждением. */
function HiddenList({
  hidden,
  onUnmark,
  onUnmarkAll,
}: {
  hidden: Chunk[];
  onUnmark: (chunkId: string) => void;
  onUnmarkAll: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <details className="rounded-lg border border-slate-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm">
        <span className="font-medium text-slate-700">Скрыто как выученное: {hidden.length}</span>
        <span className="text-slate-500"> · эти фразы не попадаются в тренировках</span>
      </summary>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-4 py-2 text-sm">
        {confirm ? (
          <>
            <span className="text-slate-700">Вернуть все {hidden.length} в тренировки?</span>
            <button
              onClick={() => {
                onUnmarkAll();
                setConfirm(false);
              }}
              className="rounded-lg bg-brand-600 px-3 py-1 font-medium text-white hover:bg-brand-700"
            >
              Да, вернуть все
            </button>
            <button onClick={() => setConfirm(false)} className="rounded-lg border border-slate-300 px-3 py-1 hover:border-slate-400">
              Отмена
            </button>
          </>
        ) : (
          <button onClick={() => setConfirm(true)} className="text-brand-700 hover:underline">
            Вернуть все
          </button>
        )}
      </div>
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {hidden.map((c) => (
          <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2 text-sm">
            <span>
              <b lang="pl">{c.pl}</b> <span className="text-slate-500">— {c.ru}</span>
              <span className="ml-2 text-xs text-slate-400">{topicsById.get(c.topic)?.title}</span>
            </span>
            <button onClick={() => onUnmark(c.id)} className="text-brand-700 hover:underline">
              Вернуть
            </button>
          </li>
        ))}
      </ul>
    </details>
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

/** Лимит новых в день (настройки): сколько осталось на сегодня. */
function NewLimitNote({ left }: { left: number }) {
  if (!Number.isFinite(left)) return null;
  return (
    <p className="text-xs font-medium text-slate-700">
      {left > 0
        ? `Лимит новых на сегодня: осталось ${left}.`
        : 'Лимит новых на сегодня исчерпан — «Умная» даёт только ошибки и повторение.'}
    </p>
  );
}
