import { useMemo, useRef, useState } from 'react';
import { bank, rules } from '../data';
import { confusionOf, CONFUSIONS, filtersOf, focusOf, NO_FILTERS, type Focus, type FocusFilters } from '../confusions';
import {
  ALL_MODES,
  CASES_MODES,
  countAvailable,
  effectiveSettings,
  fallbackMode,
  type CasesMode,
  isSentenceMode,
  NUMBER_FILTERS,
  POS_FILTERS,
  PAIRS_FILTER,
  TOP_WORDS_FILTERS,
  POOL_CHOICES,
  splitModes,
  hardWordsAvailable,
  poolCounts,
  type PoolChoice,
  type SessionSettings,
  type StateMap,
} from '../exercises';
import type { WordSets } from '../../../core/hardWords';
import { CASE_LABELS, caseHint } from '../labels';
import { SKILL_LABELS, skillOfMode } from '../progress';
import { CASES, type Case } from '../types';
import { ProgressBar } from '../../../ui/ProgressBar';
import { CasesHardNote } from './CasesHardNote';
import { startOfDay } from '../../../core/srs';
import { casesPrefs, casesSmart } from '../prefs';
import { t, tp } from '../../../core/i18n';

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active
      ? 'border-brand-600 bg-brand-600 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

const FOCUS_TABS: { id: Focus; title: string }[] = [
  { id: 'all', get title() { return t({ ru: 'Всё подряд', pl: 'Wszystko' }); } },
  { id: 'confusion', get title() { return t({ ru: 'Частая путаница', pl: 'Częste pomyłki' }); } },
  { id: 'custom', get title() { return t({ ru: 'Свои фильтры', pl: 'Własne filtry' }); } },
];

/** Сколько предложений в каждом наборе «Частой путаницы» */
const confusionSizes = new Map(
  CONFUSIONS.map((c) => [c.id, bank.sentences.filter((s) => s.slots.some((sl) => c.rules.includes(sl.rule))).length]),
);

const sentencesLabel = (n: number) =>
  `${n} ${tp(n, { ru: ['предложение', 'предложения', 'предложений'], pl: ['zdanie', 'zdania', 'zdań'] })}`;

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function SetupForm({
  settings,
  states,
  dayStart,
  words,
  onChange,
  onStart,
}: {
  settings: SessionSettings;
  states: StateMap;
  /** Статусы на начало сегодня — для «+N за сегодня» */
  dayStart: StateMap;
  /** Трудные и недавно трудные слова — для группы «Трудные слова» */
  words: WordSets;
  onChange: (s: SessionSettings) => void;
  onStart: () => void;
}) {
  const prefs = useMemo(() => casesPrefs.load(), []);
  const visible = useMemo(() => ALL_MODES.filter((m) => prefs.visibleModes.includes(m)), [prefs]);
  // в «Двух фазах» выбор режимов не участвует — считаем по «Впиши форму»
  const eff = useMemo(() => effectiveSettings(settings), [settings]);
  const available = useMemo(() => countAvailable(bank, eff, states, words), [eff, states, words]);
  const counts = useMemo(() => poolCounts(bank, eff, states), [eff, states]);
  const before = useMemo(() => poolCounts(bank, eff, dayStart, startOfDay(Date.now())), [eff, dayStart]);
  const poolCount = (p: PoolChoice) => countAvailable(bank, { ...eff, pool: p }, states, words);
  // «Трудные слова» — число слов (не заданий)
  const hard = useMemo(() => hardWordsAvailable(bank, settings, words), [settings, words]);
  const sentenceMode = eff.modes.some(isSentenceMode);
  const skills = [...new Set(eff.modes.map(skillOfMode))];
  // «Дополнительные режимы» — в свёрнутой секции; «Все режимы» — только основные, выбранные дополнительные не трогает
  const { main, extra } = useMemo(() => splitModes(visible), [visible]);
  const allSelected = !settings.twoPhase && main.every((m) => settings.modes.includes(m));
  const extraOn = settings.twoPhase ? [] : extra.filter((m) => settings.modes.includes(m));
  // «Две фазы» — взаимоисключающий режим: выбор другого режима его снимает, и наоборот
  const toggleMode = (m: CasesMode) => {
    if (settings.twoPhase) return set({ twoPhase: false, modes: [m] });
    const next = toggle(settings.modes, m);
    if (next.length) set({ modes: visible.filter((x) => next.includes(x)) }); // хотя бы один режим
  };
  const cardsOf = (ids: CasesMode[]): ModeCardProps[] =>
    CASES_MODES.filter((m) => ids.includes(m.id)).map((m) => ({
      id: m.id,
      title: m.title,
      hint: m.hint,
      on: !settings.twoPhase && settings.modes.includes(m.id),
      onClick: () => toggleMode(m.id),
    }));
  const modeCards: ModeCardProps[] = [
    ...cardsOf(main),
    {
      id: 'two-phase',
      title: t({ ru: 'Две фазы', pl: 'Dwie fazy' }),
      hint: t({
        ru: 'Сначала выбери форму, потом впиши сам — те же предложения',
        pl: 'Najpierw wybierz formę, potem wpisz ją sam — te same zdania',
      }),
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

  // «Что тренировать»: вкладка — состояние формы, а сами фильтры живут в настройках
  const [focus, setFocus] = useState<Focus>(() => focusOf(settings));
  const confusion = confusionOf(settings.rules);
  /** Что было выбрано на вкладках, с которых ушли, — чтобы вернуть при возврате */
  const kept = useRef<{ custom: FocusFilters; confusion: string[] }>({ custom: NO_FILTERS, confusion: CONFUSIONS[0].rules });
  const pickConfusion = (r: string[]) => {
    // наборы состоят из предложений: если таких режимов не выбрано, включаем подходящий
    const modes = sentenceMode ? settings.modes : [visible.find((m) => m === 'type-form') ?? visible.find(isSentenceMode) ?? 'type-form'];
    set({ ...NO_FILTERS, rules: r, modes });
  };
  const switchFocus = (next: Focus) => {
    if (next === focus) return;
    if (focus === 'custom') kept.current.custom = filtersOf(settings);
    if (focus === 'confusion') kept.current.confusion = settings.rules;
    setFocus(next);
    if (next === 'all') set(NO_FILTERS);
    else if (next === 'custom') set(kept.current.custom);
    else pickConfusion(kept.current.confusion);
  };
  const selectedTitles = rules.filter((r) => settings.rules.includes(r.id)).map((r) => r.title);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Новый подход', pl: 'Nowa seria' })}</h1>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-500">
            {t({ ru: 'Режимы', pl: 'Tryby' })}{' '}
            <span className="font-normal">
              {t({
                ru: '(можно несколько — будут вперемешку; «Две фазы» — отдельно)',
                pl: '(można kilka — będą na przemian; „Dwie fazy” — osobno)',
              })}
            </span>
          </h2>
          <button
            onClick={() => set({ twoPhase: false, modes: allSelected ? [fallbackMode(visible)] : visible.filter((m) => main.includes(m) || extraOn.includes(m)) })}
            className="text-sm text-brand-700 hover:underline"
          >
            {allSelected ? t({ ru: 'Сбросить', pl: 'Wyczyść' }) : t({ ru: 'Все режимы', pl: 'Wszystkie tryby' })}
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {modeCards.map((m) => (
            <ModeCard key={m.id} {...m} />
          ))}
        </div>
        {extra.length > 0 && (
          <details className="group rounded-lg border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm">
                <span className="font-medium text-slate-700">
                  {t({ ru: 'Дополнительные режимы', pl: 'Dodatkowe tryby' })}
                </span>
                {extraOn.length > 0 && (
                  <span className="text-brand-700">
                    {' '}
                    · {t({ ru: 'выбрано', pl: 'wybrano' })}: {cardsOf(extraOn).map((m) => m.title).join(', ')}
                  </span>
                )}
              </span>
              <span className="text-slate-400 transition group-open:rotate-180">▾</span>
            </summary>
            <div className="grid gap-2 border-t border-slate-100 p-3 sm:grid-cols-3">
              {cardsOf(extra).map((m) => (
                <ModeCard key={m.id} {...m} />
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Что тренировать', pl: 'Co ćwiczyć' })}</h2>
        <div
          className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate-300 text-sm"
          role="radiogroup"
          aria-label={t({ ru: 'Что тренировать', pl: 'Co ćwiczyć' })}
        >
          {FOCUS_TABS.map((f) => (
            <button
              key={f.id}
              role="radio"
              aria-checked={focus === f.id}
              onClick={() => switchFocus(f.id)}
              className={`px-1.5 py-2 transition sm:px-3 ${
                focus === f.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.title}
            </button>
          ))}
        </div>

        {focus === 'all' && (
          <p className="text-sm text-slate-500">
            {t({ ru: 'Все падежи и правила вперемешку.', pl: 'Wszystkie przypadki i reguły na przemian.' })}
          </p>
        )}

        {focus === 'confusion' && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t({ ru: 'Частая путаница', pl: 'Częste pomyłki' })}>
              {CONFUSIONS.map((c) => (
                <button
                  key={c.id}
                  role="radio"
                  aria-checked={confusion?.id === c.id}
                  onClick={() => pickConfusion(c.rules)}
                  className={`flex flex-col rounded-lg border p-3 text-left transition ${
                    confusion?.id === c.id
                      ? 'border-brand-600 bg-brand-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="font-medium leading-snug">{c.title}</span>
                  <span className="mt-0.5 text-sm text-slate-500" lang="pl">
                    {c.example}
                  </span>
                  <span className="mt-auto pt-1 text-xs text-slate-400">
                    {sentencesLabel(confusionSizes.get(c.id) ?? 0)}
                  </span>
                </button>
              ))}
            </div>
            {eff.modes.some((m) => !isSentenceMode(m)) && (
              <p className="text-xs text-slate-500">
                {t({
                  ru: '«Просклоняй» и «Местоимения» здесь не участвуют: наборы состоят из предложений.',
                  pl: '„Odmień” i „Zaimki” tu nie działają: zestawy składają się ze zdań.',
                })}
              </p>
            )}
          </>
        )}

        {focus === 'custom' && (
          <div className="space-y-6 rounded-lg border border-slate-200 bg-white p-4">
            <section className="space-y-2">
              <h2 className="text-sm font-medium text-slate-500">
                {t({ ru: 'Падежи', pl: 'Przypadki' })}{' '}
                <span className="font-normal">{t({ ru: '(ничего не выбрано — все)', pl: '(nic nie wybrano — wszystkie)' })}</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {CASES.map((c: Case) => (
                  <button
                    key={c}
                    className={chip(settings.cases.includes(c))}
                    onClick={() => set({ cases: toggle(settings.cases, c), rules: [] })}
                    title={caseHint(c)}
                  >
                    {CASE_LABELS[c].pl}
                  </button>
                ))}
              </div>
            </section>

            {eff.modes.some((m) => m !== 'pronouns') && (
              <section className="space-y-2">
                <h2 className="text-sm font-medium text-slate-500">
                  {t({ ru: 'Части речи', pl: 'Części mowy' })}{' '}
                  <span className="font-normal">{t({ ru: '(ничего не выбрано — все)', pl: '(nic nie wybrano — wszystkie)' })}</span>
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
                    {t({
                      ru: 'Только пары: склоняешь прилагательное и существительное вместе (nowy dom → nowym domu).',
                      pl: 'Tylko pary: odmieniasz przymiotnik i rzeczownik razem (nowy dom → nowym domu).',
                    })}
                  </p>
                )}
              </section>
            )}

            {sentenceMode && (
              <details className="group rounded-lg border border-slate-200 bg-white" open={settings.rules.length > 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <span className="text-sm">
                    <span className="font-medium text-slate-700">{t({ ru: 'Правила', pl: 'Reguły' })}</span>
                    <span className="text-slate-500">
                      {' '}
                      ·{' '}
                      {selectedTitles.length === 0
                        ? t({ ru: 'все', pl: 'wszystkie' })
                        : selectedTitles.length <= 2
                          ? selectedTitles.join(', ')
                          : t({ ru: `выбрано ${selectedTitles.length}`, pl: `wybrano ${selectedTitles.length}` })}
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
                      {t({ ru: 'Сбросить выбор правил', pl: 'Wyczyść wybór reguł' })}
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
                  {t({ ru: 'Только исключения', pl: 'Tylko wyjątki' })}
                </label>
              )}
              <div className="flex items-center gap-2" role="radiogroup" aria-label={t({ ru: 'Число', pl: 'Liczba' })}>
                <span className="text-slate-500">{t({ ru: 'Число', pl: 'Liczba' })}:</span>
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
            </div>
          </div>
        )}

        {focus !== 'confusion' && eff.modes.includes('decline') && (
          <div className="flex items-center gap-2 text-sm" role="radiogroup" aria-label={t({ ru: 'Слова для склонения', pl: 'Słowa do odmiany' })}>
            <span className="text-slate-500">{t({ ru: 'Слова', pl: 'Słowa' })}:</span>
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-300">
              {TOP_WORDS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="radio"
                  aria-checked={settings.topWords === f.id}
                  onClick={() => set({ topWords: f.id })}
                  title={
                    f.id
                      ? t({ ru: `${f.id} самых частых существительных`, pl: `${f.id} najczęstszych rzeczowników` })
                      : t({ ru: 'Все слова, включая редкие исключения', pl: 'Wszystkie słowa, łącznie z rzadkimi wyjątkami' })
                  }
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
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">
          {settings.twoPhase
            ? t({ ru: 'Количество предложений (каждое будет дважды)', pl: 'Liczba zdań (każde będzie dwa razy)' })
            : t({ ru: 'Количество вопросов', pl: 'Liczba pytań' })}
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
          <h2 className="text-sm font-medium text-slate-500">{t({ ru: 'Какие задания', pl: 'Jakie zadania' })}</h2>
          <span className="text-xs text-slate-400">
            {t({ ru: 'прогресс', pl: 'postępy' })}: {skills.map((s) => SKILL_LABELS[s]).join(' + ')}
          </span>
        </div>
        <CasesHardNote settings={settings} words={words} visible={visible} />
        <div className="flex flex-wrap gap-2">
          {POOL_CHOICES.map((p) => (
            <button
              key={p.id}
              title={p.hint}
              className={chip(settings.pool === p.id)}
              onClick={() => set({ pool: p.id })}
            >
              {p.title} <span className="opacity-70">{p.id === 'hard' ? hard.total : poolCount(p.id)}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{POOL_CHOICES.find((p) => p.id === settings.pool)?.hint}</p>
        {settings.pool === 'smart' && <NewLimitNote left={casesSmart(states).newLeft} />}
        <ProgressBar counts={counts} before={before} />
      </section>

      <div className="flex items-center gap-4 border-t border-slate-200 pt-6">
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
                ru: 'Трудных слов нет: все слова с ошибками уже отвечены верно в 3 разных дня (или они не под эти фильтры)',
                pl: 'Brak trudnych słów: wszystkie słowa z błędami już poprawnie w 3 różne dni (albo nie pasują do filtrów)',
              })
            : available === 0
            ? t({ ru: 'Нет заданий под эти фильтры', pl: 'Brak zadań dla tych filtrów' })
            : t({
                ru: `Доступно заданий: ${available}${available < settings.count ? ` — подход будет из ${available}` : ''}`,
                pl: `Dostępnych zadań: ${available}${available < settings.count ? ` — seria będzie z ${available}` : ''}`,
              })}
        </span>
      </div>
    </div>
  );
}

interface ModeCardProps {
  id: string;
  title: string;
  hint: string;
  on: boolean;
  onClick: () => void;
}

function ModeCard({ title, hint, on, onClick }: ModeCardProps) {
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
        ? t({ ru: `Лимит новых на сегодня: осталось ${left}.`, pl: `Limit nowych na dziś: zostało ${left}.` })
        : t({
            ru: 'Лимит новых на сегодня исчерпан — «Умная» даёт только ошибки и повторение.',
            pl: 'Limit nowych na dziś wyczerpany — „Inteligentna” daje tylko błędy i powtórki.',
          })}
    </p>
  );
}
