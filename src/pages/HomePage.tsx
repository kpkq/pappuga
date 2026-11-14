import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { attemptStore } from '../core/attempts/store';
import { lexemes, rules, sentences } from '../modules/cases/data';
import { CASES_MODES } from '../modules/cases/exercises';
import { ParrotIcon, Wordmark } from '../ui/Brand';

const MODE_EMOJI: Record<string, string> = {
  'choose-form': '🔘',
  'choose-case': '🏷️',
  'type-form': '⌨️',
  mixed: '🔀',
  decline: '📋',
  pronouns: '👥',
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

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-brand-700 px-6 py-8 text-white sm:px-10">
        {/* декоративные «перья» */}
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-brand-500/40" />
        <div className="pointer-events-none absolute -bottom-16 right-24 size-40 rounded-full bg-beak-400/25" />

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
              Тренажёр польских падежей: склоняй, выбирай, вписывай — и смотри, в каком правиле ты ошибаешься.
            </p>
            <Link
              to="/train"
              className="inline-block rounded-lg bg-beak-400 px-5 py-3 font-semibold text-slate-900 shadow hover:bg-beak-300"
            >
              Начать тренировку →
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact value={sentences.length} label="предложений" />
        <Fact value={rules.length} label="правил" />
        <Fact value={lexemes.length} label="слов с таблицами" />
        <Fact value={exceptions} label="заданий с исключениями" />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Режимы</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {CASES_MODES.map((m) => (
            <Link
              key={m.id}
              to="/train"
              state={{ preset: { mode: m.id } }}
              className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-500 hover:shadow-sm"
            >
              <div className="text-2xl">{MODE_EMOJI[m.id]}</div>
              <div className="mt-1 font-medium group-hover:text-brand-700">{m.title}</div>
              <div className="text-sm text-slate-500">{m.hint}</div>
            </Link>
          ))}
        </div>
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
