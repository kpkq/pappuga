import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../core/attempts/store';
import { bank, lexemes, rules, sentences } from '../modules/cases/data';
import { CASES_MODES, DEFAULT_SETTINGS, poolCounts } from '../modules/cases/exercises';
import { ProgressBar } from '../ui/ProgressBar';
import { startOfDay } from '../core/srs';
import { useProgress } from '../modules/cases/useProgress';
import { loadActiveSession } from '../modules/cases/activeSession';
import { MODULES, trainPath } from '../modules/registry';
import { chunkSession } from '../modules/chunks/activeSession';
import { verbSession } from '../modules/verbs/activeSession';
import { useChunkProgress } from '../modules/chunks/useChunkProgress';
import { useKnownMarks } from '../modules/chunks/knownMarks';
import { TopicGrid } from '../modules/chunks/ui/TopicGrid';
import type { ChunkPreset } from '../modules/chunks/ui/ChunksTrain';
import { ParrotIcon, Wordmark } from '../ui/Brand';
import { t } from '../core/i18n';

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
  const { states, dayStart } = useProgress();
  const recognition = useMemo(() => poolCounts(bank, DEFAULT_SETTINGS, states), [states]);
  const production = useMemo(() => poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'] }, states), [states]);
  // на начало сегодня — для «+N за сегодня»
  const before = useMemo(() => {
    const today = startOfDay(Date.now());
    return {
      recognition: poolCounts(bank, DEFAULT_SETTINGS, dayStart, today),
      production: poolCounts(bank, { ...DEFAULT_SETTINGS, modes: ['type-form'] }, dayStart, today),
    };
  }, [dayStart]);
  const dueTotal = recognition.errors + recognition.due + production.errors + production.due;
  const [active] = useState(() => loadActiveSession());
  const [activeChunks] = useState(() => chunkSession.load());
  const [activeVerbs] = useState(() => verbSession.load());
  const { states: chunkStates, dayStart: chunkDayStart } = useChunkProgress();
  const { known: knownChunks } = useKnownMarks();
  const navigate = useNavigate();

  return (
    <div className="space-y-8">
      {[
        { s: active, to: '/train/cases', title: t({ ru: 'Падежи', pl: 'Przypadki' }) },
        { s: activeChunks, to: '/train/chunks', title: t({ ru: 'Чанки', pl: 'Zwroty' }) },
        { s: activeVerbs, to: '/train/verbs', title: t({ ru: 'Глаголы', pl: 'Czasowniki' }) },
      ].map(
        ({ s, to, title }) =>
          s && (
            <Link
              key={to}
              to={to}
              className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 hover:border-brand-500"
            >
              <span>
                <span className="block font-medium">
                  {t({ ru: 'Незаконченный подход', pl: 'Niedokończona seria' })} · {title}
                </span>
                <span className="text-sm text-slate-600">
                  {t({
                    ru: `Отвечено ${s.attempts.length} из ${s.exercises.length}`,
                    pl: `Odpowiedzi: ${s.attempts.length} z ${s.exercises.length}`,
                  })}
                </span>
              </span>
              <span className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white">
                {t({ ru: 'Продолжить →', pl: 'Kontynuuj →' })}
              </span>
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
              {t({
                ru: 'Тренажёр польского: падежи с разбором ошибок по правилам и чанки — готовые фразы по темам.',
                pl: 'Trener polskiego: przypadki z omówieniem błędów według reguł i gotowe zwroty według tematów.',
              })}
            </p>
            <Link
              to="/train/cases"
              className="inline-block rounded-lg bg-white px-5 py-3 font-semibold text-brand-700 shadow hover:bg-brand-50"
            >
              {t({ ru: 'Начать тренировку →', pl: 'Zacznij trening →' })}
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">{t({ ru: 'Модули', pl: 'Moduły' })}</h2>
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
                    <span className="rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-500">
                      {t({ ru: 'в разработке', pl: 'w przygotowaniu' })}
                    </span>
                  )}
                </span>
                <span className="block text-sm text-slate-500">{m.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact value={sentences.length} label={t({ ru: 'предложений', pl: 'zdań' })} />
        <Fact value={rules.length} label={t({ ru: 'правил', pl: 'reguł' })} />
        <Fact value={lexemes.length} label={t({ ru: 'слов с таблицами', pl: 'słów z tabelami odmiany' })} />
        <Fact value={exceptions} label={t({ ru: 'заданий с исключениями', pl: 'zadań z wyjątkami' })} />
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{t({ ru: 'Падежи — твой прогресс', pl: 'Przypadki — twoje postępy' })}</h2>
            <p className="text-sm text-slate-500">
              {t({
                ru: 'Выучено = верно 3 раза подряд в срок: сейчас, через 1 день и ещё через 3. Дальше повторение через 7, 14, 30 дней. Ответ раньше срока — тренировка, в зачёт не идёт.',
                pl: 'Opanowane = poprawnie 3 razy z rzędu w terminie: teraz, po 1 dniu i po kolejnych 3. Dalej powtórki po 7, 14, 30 dniach. Odpowiedź przed terminem to trening, nie liczy się.',
              })}
            </p>
          </div>
          <Link
            to="/train/cases"
            state={{ preset: { pool: 'smart' } }}
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Умная тренировка', pl: 'Inteligentny trening' })}
            {dueTotal > 0 && <span className="ml-2 rounded-full bg-beak-400 px-2 text-sm text-slate-900">{dueTotal}</span>}
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-sm font-medium">{t({ ru: 'Выбор из вариантов', pl: 'Wybór z odpowiedzi' })}</div>
            <ProgressBar counts={recognition} before={before.recognition} />
          </div>
          <div className="space-y-1.5">
            <div className="text-sm font-medium">
              {t({ ru: 'Ввод с клавиатуры (предложения)', pl: 'Wpisywanie z klawiatury (zdania)' })}
            </div>
            <ProgressBar counts={production} before={before.production} />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">{t({ ru: 'Режимы падежей', pl: 'Tryby: przypadki' })}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ...CASES_MODES.map((m) => ({ ...m, preset: { modes: [m.id], twoPhase: false } })),
            {
              id: 'two-phase',
              title: t({ ru: 'Две фазы', pl: 'Dwie fazy' }),
              hint: t({
                ru: 'Сначала выбери форму, потом впиши сам — те же предложения',
                pl: 'Najpierw wybierz formę, potem wpisz ją sam — te same zdania',
              }),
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
          <h2 className="font-semibold">{t({ ru: 'Чанки — темы', pl: 'Zwroty — tematy' })}</h2>
          <Link to="/train/chunks" className="text-sm text-brand-700 hover:underline">
            {t({ ru: 'Настроить подход →', pl: 'Ustaw serię →' })}
          </Link>
        </div>
        <TopicGrid
          states={chunkStates}
          dayStart={chunkDayStart}
          known={knownChunks}
          onTrain={(ids) =>
            navigate('/train/chunks', { state: { preset: { topics: ids }, start: true } satisfies ChunkPreset })
          }
        />
      </section>

      {attemptCount !== null && attemptCount > 0 && (
        <p className="text-sm text-slate-500">
          {t({ ru: 'Всего ответов', pl: 'Wszystkich odpowiedzi' })}: {attemptCount} ·{' '}
          <Link to="/stats" className="text-brand-700 hover:underline">
            {t({ ru: 'посмотреть статистику', pl: 'zobacz statystyki' })}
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
