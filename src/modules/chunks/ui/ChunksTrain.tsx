import type { WordSets } from '../../../core/hardWords';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Attempt } from '../../../core/types';
import type { Chunk } from '../types';
import { chunkSession } from '../activeSession';
import { chunks } from '../data';
import {
  buildChunkExercises,
  DEFAULT_CHUNK_SETTINGS,
  hardPhrasesAvailable,
  rebuildExercises,
  type ChunkExercise,
  type ChunkSettings,
} from '../exercises';
import { LADDER, type VariantResults } from '../progress';
import { nearestCount } from '../../../core/prefs';
import { chunkPrefs, chunkSmart, type ChunkPrefs } from '../prefs';
import { useKnownMarks } from '../knownMarks';
import { useChunkProgress } from '../useChunkProgress';
import { MatchGame } from './MatchGame';
import { ChunkSession } from './Session';
import { ChunkSetupForm } from './SetupForm';
import { ChunkSummary } from './Summary';
import { HardDoneNote } from '../../../ui/HardWordsCard';
import { t } from '../../../core/i18n';

const SETTINGS_KEY = 'plapp.chunks.settings';

function loadSettings(): ChunkSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChunkSettings> & { v?: number };
      const s = { ...DEFAULT_CHUNK_SETTINGS, ...parsed };
      delete (s as { v?: number }).v;
      s.stages = s.stages.filter((m) => LADDER.includes(m));
      // до v2 «Знакомство» было только отдельно — сохранённые stages к нему не относились
      if (s.cards && !s.auto && !parsed.v) s.stages = [];
      // пустые ступени допустимы только вместе со «Знакомством»
      if (!s.stages.length && !(s.cards && !s.auto)) s.stages = [...LADDER];
      const counts = chunkPrefs.load().counts;
      if (!counts.includes(s.count)) s.count = nearestCount(s.count, counts);
      return s;
    }
  } catch {
    /* по умолчанию */
  }
  return DEFAULT_CHUNK_SETTINGS;
}

/** Поведение подбора из настроек модуля. */
const buildOptions = (
  states: Parameters<typeof chunkSmart>[0],
  variants: VariantResults,
  words: WordSets,
  p: ChunkPrefs = chunkPrefs.load(),
) => ({
  smart: chunkSmart(states, p),
  errorDropsStage: p.errorDropsStage,
  autoIntro: p.autoIntro,
  variants,
  words,
});

function saveSettings(s: ChunkSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, v: 2 }));
  } catch {
    /* не критично */
  }
}

/**
 * Пресет со страниц: настройки + сразу начать (главная — «Тренировать тему»),
 * или конкретные фразы (статистика — «Тренировать эти»).
 */
export interface ChunkPreset {
  preset?: Partial<ChunkSettings>;
  start?: boolean;
  /** Подход ровно из этих чанков (ступень — авто, без учёта фильтров и групп) */
  ids?: string[];
}

type Phase =
  | { name: 'setup' }
  | { name: 'session'; exercises: ChunkExercise[]; run: number; startedAt: number; initialAttempts: Attempt[] }
  | { name: 'summary'; exercises: ChunkExercise[]; attempts: Attempt[] }
  | { name: 'cards'; chunks: Chunk[]; run: number }
  /** Разминка: новые фразы подхода сначала соединяются с переводом, потом — сами задания */
  | { name: 'warmup'; chunks: Chunk[]; exercises: ChunkExercise[]; run: number };

export default function ChunksTrain() {
  const location = useLocation();
  const nav = (location.state as ChunkPreset | null) ?? {};
  const [settings, setSettings] = useState<ChunkSettings>(() => ({ ...loadSettings(), ...nav.preset }));
  const [saved, setSaved] = useState(() => chunkSession.load());
  const [phase, setPhase] = useState<Phase>(() =>
    saved && !nav.preset && !nav.ids
      ? { name: 'session', exercises: saved.exercises, run: Date.now(), startedAt: saved.startedAt, initialAttempts: saved.attempts }
      : { name: 'setup' },
  );
  const { states, dayStart, last, variants, words, loaded, reload } = useChunkProgress();
  const { known, mark, unmark, unmarkAll } = useKnownMarks();

  const startWith = useCallback((exercises: ChunkExercise[]) => {
    const startedAt = Date.now();
    chunkSession.save({ exercises, attempts: [], startedAt });
    setSaved(null);
    setPhase({ name: 'session', exercises, run: startedAt, startedAt, initialAttempts: [] });
  }, []);

  // две и больше новых фразы — сначала сопоставление (вместо карточек знакомства), одна — карточка как раньше
  const launch = useCallback(
    (exercises: ChunkExercise[]) => {
      const fresh = exercises.filter((e) => e.intro);
      if (fresh.length < 2) return startWith(exercises);
      setPhase({
        name: 'warmup',
        chunks: fresh.map((e) => e.chunk),
        exercises: exercises.map((e) => (e.intro ? { ...e, intro: false } : e)),
        run: Date.now(),
      });
    },
    [startWith],
  );

  // подбор может не набрать ни одной фразы (например, «Ошибки» без ошибок) — не начинаем, а объясняем
  const [notice, setNotice] = useState<string | null>(null);
  const start = useCallback(
    (s: ChunkSettings) => {
      saveSettings(s);
      const exs = buildChunkExercises(chunks, s, Math.random, states, last, known, buildOptions(states, variants, words));
      if (exs.length) {
        setNotice(null);
        const cards = s.cards && !s.auto;
        // только «Знакомство» — сопоставление пар: без ответов и без сохранения незаконченного подхода
        if (cards && !s.stages.length) setPhase({ name: 'cards', chunks: exs.map((e) => e.chunk), run: Date.now() });
        // «Знакомство» + ступени — сначала сопоставление всех фраз подхода, потом задания
        else if (cards) setPhase({ name: 'warmup', chunks: exs.map((e) => e.chunk), exercises: exs, run: Date.now() });
        else launch(exs);
        return;
      }
      setNotice(t({ ru: 'Под эти фильтры и группу сейчас нет фраз.', pl: 'Dla tych filtrów i grupy nie ma teraz zwrotów.' }));
      setPhase({ name: 'setup' });
    },
    [launch, states, last, variants, words, known],
  );

  const trainTopic = (topicIds: string[]) => {
    const s = { ...settings, topics: topicIds };
    setSettings(s);
    start(s);
  };

  // «Тренировать тему» с главной — начать сразу, как только загрузился прогресс
  const autoStarted = useRef(false);
  useEffect(() => {
    if ((!nav.start && !nav.ids) || !loaded || autoStarted.current) return;
    autoStarted.current = true;
    if (nav.ids) {
      // настройки пользователя не трогаем и не сохраняем — это разовый подход
      const ids = new Set(nav.ids);
      const picked = chunks.filter((c) => ids.has(c.id));
      const s: ChunkSettings = { ...settings, topics: [], types: [], levels: [], auto: true, pool: 'all', count: picked.length };
      launch(buildChunkExercises(picked, s, Math.random, states, last, known, buildOptions(states, variants, words)));
    } else start(settings);
  }, [nav.start, nav.ids, loaded, start, launch, settings, states, last, variants, words, known]);

  const progress = useCallback(
    (attempts: Attempt[], exercises: ChunkExercise[]) => {
      if (phase.name !== 'session') return;
      chunkSession.save({ exercises, attempts, startedAt: phase.startedAt });
    },
    [phase],
  );

  const finish = useCallback(
    (attempts: Attempt[], exercises: ChunkExercise[]) => {
      chunkSession.clear();
      setPhase((p) => (p.name === 'session' ? { name: 'summary', exercises, attempts } : p));
      reload();
    },
    [reload],
  );

  if (phase.name === 'session')
    return (
      <ChunkSession
        key={phase.run}
        exercises={phase.exercises}
        initialAttempts={phase.initialAttempts}
        onProgress={progress}
        onFinish={finish}
        known={known}
        onMarkKnown={mark}
        onUnmarkKnown={unmark}
        onQuit={() => {
          chunkSession.clear();
          reload();
          setPhase({ name: 'setup' });
        }}
      />
    );

  if (phase.name === 'cards')
    return (
      <MatchGame
        key={phase.run}
        chunks={phase.chunks}
        onAgain={() => start(settings)}
        onSetup={() => {
          reload();
          setPhase({ name: 'setup' });
        }}
      />
    );

  if (phase.name === 'warmup') {
    const exercises = phase.exercises;
    return (
      <MatchGame
        key={phase.run}
        chunks={phase.chunks}
        onContinue={() => startWith(exercises)}
        onSetup={() => setPhase({ name: 'setup' })}
      />
    );
  }

  if (phase.name === 'summary')
    return (
      <ChunkSummary
        exercises={phase.exercises}
        attempts={phase.attempts}
        onRepeatMistakes={(exs) => startWith(rebuildExercises(exs, Math.random, known))}
        onAgain={() => start(settings)}
        onSetup={() => setPhase({ name: 'setup' })}
        // подход «Трудные фразы» прорешал последние на сегодня — сказать, что дальше второй круг (SPEC §8)
        notice={
          settings.pool === 'hard' && (
            <HardDoneNote
              {...hardPhrasesAvailable(chunks, settings, known, words)}
              noun={{ ru: 'трудные фразы', pl: 'trudne zwroty' }}
              nounGen={{ ru: 'трудных фраз', pl: 'trudnych zwrotów' }}
            />
          )
        }
      />
    );

  return (
    <div className="space-y-6">
      {saved && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm">
          <span>
            {t({
              ru: `Есть незаконченный подход: отвечено ${saved.attempts.length} из ${saved.exercises.length}.`,
              pl: `Masz niedokończoną serię: odpowiedzi ${saved.attempts.length} z ${saved.exercises.length}.`,
            })}
          </span>
          <span className="flex gap-2">
            <button
              onClick={() => {
                setPhase({
                  name: 'session',
                  exercises: saved.exercises,
                  run: Date.now(),
                  startedAt: saved.startedAt,
                  initialAttempts: saved.attempts,
                });
                setSaved(null);
              }}
              className="rounded-lg bg-brand-600 px-4 py-1.5 font-medium text-white hover:bg-brand-700"
            >
              {t({ ru: 'Продолжить', pl: 'Kontynuuj' })}
            </button>
            <button
              onClick={() => {
                chunkSession.clear();
                setSaved(null);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 hover:border-slate-400"
            >
              {t({ ru: 'Сбросить', pl: 'Odrzuć' })}
            </button>
          </span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-beak-400 bg-beak-300/30 p-4 text-sm text-slate-800">{notice}</div>
      )}
      <ChunkSetupForm
        settings={settings}
        states={states}
        dayStart={dayStart}
        words={words}
        known={known}
        onUnmarkKnown={unmark}
        onUnmarkAllKnown={unmarkAll}
        onChange={(s) => {
          setNotice(null);
          setSettings(s);
        }}
        onStart={() => start(settings)}
        onTrainTopic={trainTopic}
      />
    </div>
  );
}
