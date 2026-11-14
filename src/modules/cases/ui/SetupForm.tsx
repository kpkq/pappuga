import { useMemo } from 'react';
import { rules, sentences } from '../data';
import { CASES_MODES, candidateSlots, type SessionSettings } from '../exercises';
import { CASE_LABELS } from '../labels';
import { CASES, type Case } from '../types';

const COUNTS = [10, 20, 30];

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active
      ? 'border-red-600 bg-red-600 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function SetupForm({
  settings,
  onChange,
  onStart,
}: {
  settings: SessionSettings;
  onChange: (s: SessionSettings) => void;
  onStart: () => void;
}) {
  const available = useMemo(() => candidateSlots(sentences, settings).length, [settings]);

  // Правила, по которым есть задания (и которые подходят под выбранные падежи)
  const ruleOptions = useMemo(() => {
    const withData = new Set(sentences.flatMap((s) => s.slots.map((sl) => sl.rule)));
    return rules.filter(
      (r) =>
        withData.has(r.id) &&
        (settings.cases.length === 0 || r.cases.some((c) => settings.cases.includes(c))),
    );
  }, [settings.cases]);

  const set = (patch: Partial<SessionSettings>) => onChange({ ...settings, ...patch });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Новый подход</h1>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Режим</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {CASES_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => set({ mode: m.id })}
              className={`rounded-lg border p-3 text-left transition ${
                settings.mode === m.id
                  ? 'border-red-600 bg-red-50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="font-medium">{m.title}</div>
              <div className="text-sm text-slate-500">{m.hint}</div>
            </button>
          ))}
        </div>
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

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">
          Падежи <span className="font-normal">(ничего не выбрано — все)</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {CASES.map((c: Case) => (
            <button
              key={c}
              className={chip(settings.cases.includes(c))}
              onClick={() => set({ cases: toggle(settings.cases, c), rules: [] })}
              title={CASE_LABELS[c].ru}
            >
              {CASE_LABELS[c].pl}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">
          Правила <span className="font-normal">(ничего не выбрано — все)</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {ruleOptions.map((r) => (
            <button
              key={r.id}
              className={chip(settings.rules.includes(r.id))}
              onClick={() => set({ rules: toggle(settings.rules, r.id) })}
            >
              {r.title}
            </button>
          ))}
        </div>
      </section>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={settings.onlyExceptions}
          onChange={(e) => set({ onlyExceptions: e.target.checked })}
          className="size-4 accent-red-600"
        />
        Только исключения
      </label>

      <div className="flex items-center gap-4 border-t border-slate-200 pt-6">
        <button
          onClick={onStart}
          disabled={available === 0}
          className="rounded-lg bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Начать
        </button>
        <span className="text-sm text-slate-500">
          {available === 0
            ? 'Нет заданий под эти фильтры'
            : `Доступно заданий: ${available}${available < settings.count ? ` — подход будет из ${available}` : ''}`}
        </span>
      </div>
    </div>
  );
}
