import { useMemo } from 'react';
import { bank, rules } from '../data';
import {
  ALL_MODES,
  CASES_MODES,
  countAvailable,
  effectiveSettings,
  type CasesMode,
  isSentenceMode,
  NUMBER_FILTERS,
  POS_FILTERS,
  PAIRS_FILTER,
  TOP_WORDS_FILTERS,
  POOL_CHOICES,
  poolCounts,
  type PoolChoice,
  type SessionSettings,
  type StateMap,
} from '../exercises';
import { CASE_LABELS } from '../labels';
import { SKILL_LABELS, skillOfMode } from '../progress';
import { CASES, type Case } from '../types';
import { ProgressBar } from '../../../ui/ProgressBar';
import { casesPrefs, casesSmart } from '../prefs';

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active
      ? 'border-brand-600 bg-brand-600 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function SetupForm({
  settings,
  states,
  onChange,
  onStart,
}: {
  settings: SessionSettings;
  states: StateMap;
  onChange: (s: SessionSettings) => void;
  onStart: () => void;
}) {
  const prefs = useMemo(() => casesPrefs.load(), []);
  const visible = useMemo(() => ALL_MODES.filter((m) => prefs.visibleModes.includes(m)), [prefs]);
  // в «Двух фазах» выбор режимов не участвует — считаем по «Впиши форму»
  const eff = useMemo(() => effectiveSettings(settings), [settings]);
  const available = useMemo(() => countAvailable(bank, eff, states), [eff, states]);
  const counts = useMemo(() => poolCounts(bank, eff, states), [eff, states]);
  const poolCount = (p: PoolChoice) => countAvailable(bank, { ...eff, pool: p }, states);
  const sentenceMode = eff.modes.some(isSentenceMode);
  const skills = [...new Set(eff.modes.map(skillOfMode))];
  const allSelected = !settings.twoPhase && visible.every((m) => settings.modes.includes(m));
  // «Две фазы» — взаимоисключающий режим: выбор другого режима его снимает, и наоборот
  const toggleMode = (m: CasesMode) => {
    if (settings.twoPhase) return set({ twoPhase: false, modes: [m] });
    const next = toggle(settings.modes, m);
    if (next.length) set({ modes: visible.filter((x) => next.includes(x)) }); // хотя бы один режим
  };
  const modeCards = [
    ...CASES_MODES.filter((m) => visible.includes(m.id)).map((m) => ({
      id: m.id as string,
      title: m.title,
      hint: m.hint,
      on: !settings.twoPhase && settings.modes.includes(m.id),
      onClick: () => toggleMode(m.id),
    })),
    {
      id: 'two-phase',
      title: 'Две фазы',
      hint: 'Сначала выбери форму, потом впиши сам — те же предложения',
      on: settings.twoPhase,
      onClick: () => set({ twoPhase: !settings.twoPhase }),
    },
  ];

  // Правила с заданиями, подходящие под выбранные падежи, сгруппированные по основному падежу
  const ruleGroups = useMemo(() => {
    const withData = new Set(bank.sentences.flatMap((s) => s.slots.map((sl) => sl.rule)));
    const visible = rules.filter(
      (r) => withData.has(r.id) && (settings.cases.length === 0 || r.cases.some((c) => settings.cases.includes(c))),
    );
    return CASES.map((c) => ({ case: c, rules: visible.filter((r) => r.cases[0] === c) })).filter(
      (g) => g.rules.length > 0,
    );
  }, [settings.cases]);

  const set = (patch: Partial<SessionSettings>) => onChange({ ...settings, ...patch });
  const selectedTitles = rules.filter((r) => settings.rules.includes(r.id)).map((r) => r.title);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Новый подход</h1>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-500">
            Режимы <span className="font-normal">(можно несколько — будут вперемешку; «Две фазы» — отдельно)</span>
          </h2>
          <button
            onClick={() => set({ twoPhase: false, modes: allSelected ? [visible[0]] : visible })}
            className="text-sm text-brand-700 hover:underline"
          >
            {allSelected ? 'Сбросить' : 'Все режимы'}
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {modeCards.map((m) => {
            const on = m.on;
            return (
              <button
                key={m.id}
                role="checkbox"
                aria-checked={on}
                onClick={m.onClick}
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
                  <span className="block font-medium">{m.title}</span>
                  <span className="block text-sm text-slate-500">{m.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">
          {settings.twoPhase ? 'Количество предложений (каждое будет дважды)' : 'Количество вопросов'}
        </h2>
        <div className="flex gap-2">
          {prefs.counts.map((n) => (
            <button key={n} className={chip(settings.count === n)} onClick={() => set({ count: n })}>
              {n}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-500">Какие задания</h2>
          <span className="text-xs text-slate-400">
            прогресс: {skills.map((s) => SKILL_LABELS[s]).join(' + ')}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {POOL_CHOICES.map((p) => (
            <button
              key={p.id}
              title={p.hint}
              className={chip(settings.pool === p.id)}
              onClick={() => set({ pool: p.id })}
            >
              {p.title} <span className="opacity-70">{poolCount(p.id)}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{POOL_CHOICES.find((p) => p.id === settings.pool)?.hint}</p>
        {settings.pool === 'smart' && <NewLimitNote left={casesSmart(states).newLeft} />}
        <ProgressBar counts={counts} />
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

      {eff.modes.some((m) => m !== 'pronouns') && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">
            Части речи <span className="font-normal">(ничего не выбрано — все)</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {POS_FILTERS.map((p) => (
              <button
                key={p.id}
                className={chip(!settings.pairsOnly && settings.pos.includes(p.id))}
                role="checkbox"
                aria-checked={!settings.pairsOnly && settings.pos.includes(p.id)}
                onClick={() =>
                  set({ pairsOnly: false, pos: settings.pairsOnly ? [p.id] : toggle(settings.pos, p.id) })
                }
              >
                {p.title}
              </button>
            ))}
            {/* «Словосочетания» — взаимоисключающий вариант: выбор снимает остальные, и наоборот */}
            <button
              className={chip(!!settings.pairsOnly)}
              role="checkbox"
              aria-checked={!!settings.pairsOnly}
              onClick={() => set({ pairsOnly: !settings.pairsOnly, pos: [] })}
            >
              {PAIRS_FILTER.title}
            </button>
          </div>
          {settings.pairsOnly && (
            <p className="text-xs text-slate-500">
              Только пары: склоняешь прилагательное и существительное вместе (nowy dom → nowym domu).
            </p>
          )}
        </section>
      )}

      {sentenceMode && (
        <details className="group rounded-lg border border-slate-200 bg-white" open={settings.rules.length > 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm">
              <span className="font-medium text-slate-700">Правила</span>
              <span className="text-slate-500">
                {' '}
                ·{' '}
                {selectedTitles.length === 0
                  ? 'все'
                  : selectedTitles.length <= 2
                    ? selectedTitles.join(', ')
                    : `выбрано ${selectedTitles.length}`}
              </span>
            </span>
            <span className="text-slate-400 transition group-open:rotate-180">▾</span>
          </summary>
          <div className="space-y-4 border-t border-slate-100 px-4 py-3">
            {ruleGroups.map((g) => (
              <div key={g.case} className="space-y-1.5">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  {CASE_LABELS[g.case].pl}
                </div>
                <div className="flex flex-wrap gap-2">
                  {g.rules.map((r) => (
                    <button
                      key={r.id}
                      className={chip(settings.rules.includes(r.id))}
                      onClick={() => set({ rules: toggle(settings.rules, r.id) })}
                    >
                      {r.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {settings.rules.length > 0 && (
              <button onClick={() => set({ rules: [] })} className="text-sm text-slate-500 hover:text-slate-900">
                Сбросить выбор правил
              </button>
            )}
          </div>
        </details>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {eff.modes.some((m) => m !== 'pronouns') && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.onlyExceptions}
              onChange={(e) => set({ onlyExceptions: e.target.checked })}
              className="size-4 accent-brand-600"
            />
            Только исключения
          </label>
        )}
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Число">
          <span className="text-slate-500">Число:</span>
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-300">
            {NUMBER_FILTERS.map((f) => (
              <button
                key={f.id}
                role="radio"
                aria-checked={settings.number === f.id}
                onClick={() => set({ number: f.id })}
                className={`px-3 py-1 transition ${
                  settings.number === f.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {f.title}
              </button>
            ))}
          </div>
        </div>
        {eff.modes.includes('decline') && (
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Слова для склонения">
            <span className="text-slate-500">Слова:</span>
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-300">
              {TOP_WORDS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="radio"
                  aria-checked={settings.topWords === f.id}
                  onClick={() => set({ topWords: f.id })}
                  title={f.id ? `${f.id} самых частых существительных` : 'Все слова, включая редкие исключения'}
                  className={`px-3 py-1 transition ${
                    settings.topWords === f.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 border-t border-slate-200 pt-6">
        <button
          onClick={onStart}
          disabled={available === 0}
          className="rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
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
