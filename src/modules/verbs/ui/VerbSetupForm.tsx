import type { WordSets } from '../../../core/hardWords';
import { startOfDay } from '../../../core/srs';
import { useMemo } from 'react';
import { t } from '../../../core/i18n';
import { ProgressBar } from '../../../ui/ProgressBar';
import { HardDoneNote } from '../../../ui/HardWordsCard';
import { hardWordCount } from '../../../core/hardWords';
import { verbs } from '../data';
import {
  filteredVerbs,
  MODE_ORDER,
  pickCandidates,
  progressCounts,
  TOP_CHOICES,
  type StateMap,
  type VerbMode,
  type VerbPool,
  type VerbSettings,
} from '../exercises';
import { MODE_INFO, POOL_INFO } from '../labels';
import { COUNTS } from '../settings';

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

const card = (active: boolean) =>
  `rounded-lg border-2 p-3 text-left transition ${active ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-400'}`;

const POOLS: VerbPool[] = ['smart', 'new', 'errors', 'due', 'hard', 'all'];

/** Виды форм — вперемешку внутри режима (SPEC §16.2). */
const mix = (): [string, string][] => [
  [t({ ru: 'повелительное', pl: 'tryb rozkazujący' }), 'zróbcie, niech zrobi'],
  [t({ ru: 'вежливо', pl: 'grzecznie' }), 'niech pan zamknie'],
  [t({ ru: 'запрет', pl: 'zakaz' }), 'nie zamykaj'],
  [t({ ru: 'условное', pl: 'tryb przypuszczający' }), 'zrobiłabym'],
  [t({ ru: 'если бы', pl: 'gdyby' }), 'gdybym zrobiła'],
];

export function VerbSetupForm({
  settings,
  states,
  dayStart,
  words,
  onChange,
  onStart,
}: {
  settings: VerbSettings;
  states: StateMap;
  /** Статусы на начало сегодня — для «+N за сегодня» */
  dayStart: StateMap;
  words: WordSets;
  onChange: (s: VerbSettings) => void;
  onStart: () => void;
}) {
  const set = (patch: Partial<VerbSettings>) => onChange({ ...settings, ...patch });
  const counts = progressCounts(verbs, settings, states);
  const before = progressCounts(verbs, settings, dayStart, startOfDay(Date.now()));
  const poolCount = useMemo(() => {
    const out = {} as Record<VerbPool, number>;
    for (const p of POOLS) out[p] = pickCandidates(verbs, { ...settings, pool: p }, Math.random, states, { words }).length;
    return out;
  }, [settings, states, words]);
  // «Трудные слова»: число глаголов (не заданий); все засчитаны сегодня — плашка «второй круг»
  const hardVerbs = useMemo(
    () =>
      hardWordCount(
        pickCandidates(verbs, { ...settings, pool: 'hard' }, Math.random, states, { words }),
        (c) => [c.verb.lemma],
        words.hard,
      ),
    [settings, states, words],
  );
  // не засчитанные сегодня трудные глаголы в невыбранных режимах — подсказка, какие включить
  const hardElsewhere = useMemo(() => {
    const here = new Set(
      pickCandidates(verbs, { ...settings, pool: 'hard' }, Math.random, states, { words }).map((c) => c.verb.lemma),
    );
    return MODE_ORDER.filter((m) => !settings.modes.includes(m))
      .map((m) => {
        const ws = new Set(
          pickCandidates(verbs, { ...settings, modes: [m], pool: 'hard' }, Math.random, states, { words })
            .map((c) => c.verb.lemma)
            .filter((l) => !here.has(l) && words.hard.get(l)?.doneToday === false),
        );
        return { title: MODE_INFO[m].title, words: ws.size };
      })
      .filter((x) => x.words > 0);
  }, [settings, states, words]);
  const available = poolCount[settings.pool];
  const inScope = filteredVerbs(verbs, settings).length;
  const allModes = MODE_ORDER.every((m) => settings.modes.includes(m));
  // хотя бы один режим; порядок — как у карточек
  const toggleMode = (m: VerbMode) => {
    const next = settings.modes.includes(m) ? settings.modes.filter((x) => x !== m) : [...settings.modes, m];
    if (next.length) set({ modes: MODE_ORDER.filter((x) => next.includes(x)) });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Новый подход', pl: 'Nowa seria' })}</h1>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Режимы', pl: 'Tryby ćwiczeń' })}</h2>
          <button
            className="text-sm text-brand-700 hover:underline"
            onClick={() => set({ modes: allModes ? [MODE_ORDER[0]] : MODE_ORDER })}
          >
            {allModes ? t({ ru: 'Только первый', pl: 'Tylko pierwszy' }) : t({ ru: 'Все', pl: 'Wszystkie' })}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {MODE_ORDER.map((m) => (
            <button key={m} className={card(settings.modes.includes(m))} onClick={() => toggleMode(m)}>
              <div className="font-medium">{MODE_INFO[m].title}</div>
              <div className="text-sm text-slate-500">{MODE_INFO[m].hint}</div>
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-500">
          {t({ ru: 'Внутри режима — вперемешку:', pl: 'W każdym trybie — na przemian:' })}{' '}
          {mix().map(([name, example], i) => (
            <span key={name}>
              {i > 0 && ', '}
              {name}{' '}
              <span className="text-slate-400" lang="pl">
                ({example})
              </span>
            </span>
          ))}
        </p>
      </section>

      <section className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Глаголы', pl: 'Czasowniki' })}</h2>
          <div className="flex flex-wrap gap-2">
            {TOP_CHOICES.map((n) => (
              <button key={n} className={chip(settings.top === n)} onClick={() => set({ top: n })}>
                {n === 0 ? t({ ru: 'все', pl: 'wszystkie' }) : t({ ru: `топ-${n}`, pl: `top ${n}` })}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Формы', pl: 'Formy' })}</h2>
          <label
            className="flex cursor-pointer items-center gap-2 py-1 text-sm"
            title={t({
              ru: 'Где форма расходится с образованием «по аналогии»: zrób, weź, otwórz, idź; jadłabym, zamknęła, wiedzieli',
              pl: 'Gdzie forma odbiega od tworzenia „przez analogię”: zrób, weź, otwórz, idź; jadłabym, zamknęła, wiedzieli',
            })}
          >
            <input
              type="checkbox"
              className="size-4 accent-brand-600"
              checked={settings.hard}
              onChange={(e) => set({ hard: e.target.checked })}
            />
            {t({ ru: 'Только неправильные формы', pl: 'Tylko nieregularne formy' })}
          </label>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Количество вопросов', pl: 'Liczba pytań' })}</h2>
          <div className="flex gap-2">
            {COUNTS.map((n) => (
              <button key={n} className={chip(settings.count === n)} onClick={() => set({ count: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Какие формы', pl: 'Jakie formy' })}</h2>
        <HardDoneNote
          total={hardVerbs.total}
          left={hardVerbs.left}
          elsewhere={hardElsewhere}
          noun={{ ru: 'трудные глаголы', pl: 'trudne czasowniki' }}
          nounGen={{ ru: 'трудных глаголов', pl: 'trudnych czasowników' }}
        />
        <div className="flex flex-wrap gap-2">
          {POOLS.map((p) => (
            <button key={p} title={POOL_INFO[p].hint} className={chip(settings.pool === p)} onClick={() => set({ pool: p })}>
              {POOL_INFO[p].title} <span className="opacity-70">{p === 'hard' ? hardVerbs.total : poolCount[p]}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{POOL_INFO[settings.pool].hint}</p>
        <ProgressBar counts={counts} before={before} />
        <p className="text-xs text-slate-400">
          {t({
            ru: `Глаголов в выборке: ${inScope}. Формы — из таблиц Викисловаря.`,
            pl: `Czasowników w wyborze: ${inScope}. Formy — z tabel Wikisłownika.`,
          })}
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button
          onClick={onStart}
          disabled={available === 0}
          className="rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {t({ ru: 'Начать', pl: 'Zacznij' })}
        </button>
        <span className="text-sm text-slate-500">
          {available === 0 && settings.pool === 'hard'
            ? t({
                ru: 'Трудных глаголов нет: все глаголы с ошибками уже отвечены верно в 3 разных дня (или они не под эти фильтры)',
                pl: 'Brak trudnych czasowników: wszystkie z błędami już poprawnie w 3 różne dni (albo nie pasują do filtrów)',
              })
            : available === 0
            ? t({
                ru: 'Нет форм под эти фильтры',
                pl: 'Brak form dla tych filtrów',
              })
            : t({
                ru: `Доступно форм: ${available}${available < settings.count ? ` — подход будет из ${available}` : ''}`,
                pl: `Dostępnych form: ${available}${available < settings.count ? ` — seria będzie z ${available}` : ''}`,
              })}
        </span>
      </div>
    </div>
  );
}
