import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../core/attempts/store';
import { bank, lexemes, rules, sentences } from '../modules/cases/data';
import { CASES_MODES, DEFAULT_SETTINGS, poolCounts } from '../modules/cases/exercises';
import { ProgressBar } from '../ui/ProgressBar';
import { useProgress } from '../modules/cases/useProgress';
import { loadActiveSession } from '../modules/cases/activeSession';
import { MODULES, trainPath } from '../modules/registry';
import { chunkSession } from '../modules/chunks/activeSession';
import { useChunkProgress } from '../modules/chunks/useChunkProgress';
import { useKnownMarks } from '../modules/chunks/knownMarks';
import { TopicGrid } from '../modules/chunks/ui/TopicGrid';
import type { ChunkPreset } from '../modules/chunks/ui/ChunksTrain';
import { ParrotIcon, Wordmark } from '../ui/Brand';

const MODE_EMOJI: Record<string, string> = {
  'choose-form': '🔘',
  'choose-case': '🏷️',
  'type-form': '⌨️',
  'find-error': '🔍',
  decline: '📋',
  pronouns: '👥',
  'two-phase': '🔁',
};

export default function HomePage() {
  const [attemptCount, setAttemptCount] = useState<number | null>(null);
  useEffect(() => {
    attemptStore
      .count()
      .then(setAttemptCount)
      .catch(() => setAttemptCount(null));
  }, []);

  const exceptions = sentences.filter((s) => s.slots.some((sl) => sl.exception)).length;
  const { states } = useProgress();
  const recognition = useMemo(() => poolCounts(bank, DEFAULT_SETTINGS, states), [states]);
  const production = useMemo(() => poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'] }, states), [states]);
  const dueTotal = recognition.errors + recognition.due + production.errors + production.due;
  const [active] = useState(() => loadActiveSession());
  const [activeChunks] = useState(() => chunkSession.load());
  const { states: chunkStates } = useChunkProgress();
  const { known: knownChunks } = useKnownMarks();
  const navigate = useNavigate();

  return (
    <div className="space-y-8">
      {[
        { s: active, to: '/train/cases', title: 'Падежи' },
        { s: activeChunks, to: '/train/chunks', title: 'Чанки' },
      ].map(
        ({ s, to, title }) =>
          s && (
            <Link
              key={to}
              to={to}
              className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 hover:border-brand-500"
            >
              <span>
                <span className="block font-medium">Незаконченный подход · {title}</span>
                <span className="text-sm text-slate-600">
                  Отвечено {s.attempts.length} из {s.exercises.length}
                </span>
              </span>
              <span className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white">Продолжить →</span>
            </Link>
          ),
      )}
      <section className="relative overflow-hidden rounded-2xl bg-brand-700 px-6 py-8 text-white sm:px-10">
        {/* декоративные «перья» */}
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-brand-500/40" />
        <div className="pointer-events-none absolute -bottom-16 right-24 size-40 rounded-full bg-white/10" />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative shrink-0 self-start">
            <div className="rounded-full bg-white p-3 shadow-lg">
              <ParrotIcon className="size-20" />
            </div>
            <div className="absolute -right-24 -top-2 rounded-xl rounded-bl-none bg-white px-3 py-1.5 text-sm font-medium text-brand-800 shadow">
              Dzień dobry!
            </div>
          </div>
          <div className="space-y-3">
            <h1 className="rounded-lg bg-white px-3 py-1 text-4xl shadow-sm sm:inline-block">
              <Wordmark />
            </h1>
            <p className="text-xl font-semibold">Powtarzaj jak papuga — rozumiej jak Polak.</p>
            <p className="max-w-xl text-brand-100">
              Тренажёр польского: падежи с разбором ошибок по правилам и чанки — готовые фразы по темам.
            </p>
            <Link
              to="/train/cases"
              className="inline-block rounded-lg bg-white px-5 py-3 font-semibold text-brand-700 shadow hover:bg-brand-50"
            >
              Начать тренировку →
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Модули</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {MODULES.map((m) => (
            <Link
              key={m.id}
              to={trainPath(m.id)}
              className="group flex gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-500 hover:shadow-sm"
            >
              <span className="text-3xl" aria-hidden>
                {m.emoji}
              </span>
              <span>
                <span className="flex items-center gap-2 font-medium group-hover:text-brand-700">
                  {m.title}
                  {!m.ready && (
                    <span className="rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-500">в разработке</span>
                  )}
                </span>
                <span className="block text-sm text-slate-500">{m.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact value={sentences.length} label="предложений" />
        <Fact value={rules.length} label="правил" />
        <Fact value={lexemes.length} label="слов с таблицами" />
        <Fact value={exceptions} label="заданий с исключениями" />
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Падежи — твой прогресс</h2>
            <p className="text-sm text-slate-500">
              Выучено = верно в 3 разных дня подряд. Решённое возвращается на повторение через 1, 3, 7 дней.
            </p>
          </div>
          <Link
            to="/train/cases"
            state={{ preset: { pool: 'smart' } }}
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            Умная тренировка
            {dueTotal > 0 && <span className="ml-2 rounded-full bg-beak-400 px-2 text-sm text-slate-900">{dueTotal}</span>}
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-sm font-medium">Выбор из вариантов</div>
            <ProgressBar counts={recognition} />
          </div>
          <div className="space-y-1.5">
            <div className="text-sm font-medium">Ввод с клавиатуры (предложения)</div>
            <ProgressBar counts={production} />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Режимы падежей</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ...CASES_MODES.map((m) => ({ ...m, preset: { modes: [m.id], twoPhase: false } })),
            {
              id: 'two-phase',
              title: 'Две фазы',
              hint: 'Сначала выбери форму, потом впиши сам — те же предложения',
              preset: { twoPhase: true },
            },
          ].map((m) => (
            <Link
              key={m.id}
              to="/train/cases"
              state={{ preset: m.preset }}
              className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-500 hover:shadow-sm"
            >
              <div className="text-2xl">{MODE_EMOJI[m.id]}</div>
              <div className="mt-1 font-medium group-hover:text-brand-700">{m.title}</div>
              <div className="text-sm text-slate-500">{m.hint}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-semibold">Чанки — темы</h2>
          <Link to="/train/chunks" className="text-sm text-brand-700 hover:underline">
            Настроить подход →
          </Link>
        </div>
        <TopicGrid
          states={chunkStates}
          known={knownChunks}
          onTrain={(id) =>
            navigate('/train/chunks', { state: { preset: { topics: [id] }, start: true } satisfies ChunkPreset })
          }
        />
      </section>

      {attemptCount !== null && attemptCount > 0 && (
        <p className="text-sm text-slate-500">
          Всего ответов: {attemptCount} ·{' '}
          <Link to="/stats" className="text-brand-700 hover:underline">
            посмотреть статистику
          </Link>
        </p>
      )}
    </div>
  );
}

function Fact({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-2xl font-bold text-brand-700 tabular-nums">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}
