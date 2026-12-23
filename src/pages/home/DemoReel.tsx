import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MODULES } from '../../modules/registry';
import {
  CASES_MODES,
  countAvailable,
  DEFAULT_SETTINGS,
  effectiveSettings,
  hardWordsAvailable,
  NUMBER_FILTERS,
  PAIRS_FILTER,
  POOL_CHOICES,
  poolCounts,
  POS_FILTERS,
  type SessionSettings,
} from '../../modules/cases/exercises';
import { bank, rules, rulesById, sentences } from '../../modules/cases/data';
import { CASE_LABELS, caseName, NUMBER_LABELS, TRIGGER_LABELS } from '../../modules/cases/labels';
import { SKILL_LABELS, skillOfMode } from '../../modules/cases/progress';
import { tagLabel } from '../../modules/cases/statsLabels';
import { CASES } from '../../modules/cases/types';
import { NO_WORDS } from '../../core/hardWords';
import { ProgressBar } from '../../ui/ProgressBar';
import { ParrotIcon, Wordmark } from '../../ui/Brand';
import { t } from '../../core/i18n';

// Анимированный макет вместо гифки (SPEC §17): уменьшенная копия настоящих экранов, по ней ходит курсор.
// Подписи — те же строки, что в настоящих экранах; задание, перевод, правила, числа в форме подхода — из данных
// (как у нового пользователя, без истории). Это картинка: aria-hidden, без фокуса и нажатий; скринридеру — подпись.

type Scene = 'pick' | 'setup' | 'filter' | 'task' | 'summary' | 'stats';
const SCENES: Scene[] = ['pick', 'setup', 'filter', 'task', 'summary', 'stats'];

interface DemoState {
  scene: Scene;
  /** выбран падеж Dopełniacz */
  caseD: boolean;
  /** раскрыт список «Правила» */
  rulesOpen: boolean;
  /** выбрано правило «Предлоги с Dopełniaczem» */
  rule: boolean;
  /** форма слова вписана в поле */
  typed: boolean;
  answered: boolean;
  /** форма подхода, открытая кнопкой «Тренировать» из статистики (правило уже выбрано) */
  preset: boolean;
}

interface Step {
  set?: Partial<DemoState>;
  /** data-demo элемента, к которому едет курсор (макет «прокручивается» к нему); без него курсор стоит */
  target?: string;
  click?: boolean;
  /** сколько ждать до следующего шага, мс */
  hold: number;
}

const START: DemoState = { scene: 'pick', caseD: false, rulesOpen: false, rule: false, typed: false, answered: false, preset: false };

/** Пример задания — настоящее предложение из банка на выбранное правило (prep_gen-001: Idę do sklepu po chleb). */
const SAMPLE = sentences.find((x) => x.id === 'prep_gen-001');
const RULE_ID = SAMPLE?.slots[0].rule ?? 'prep_gen';
/** Слабое место в макете статистики — правило примера ошибки в итоге (verb_na_loc-010). */
const WEAK_RULE = 'verb_na_loc';

// /train открывается на «Падежах» с настройками по умолчанию («Впиши форму», 10 вопросов, «Умная»).
const STEPS: Step[] = [
  { set: START, target: 'home', hold: 800 },
  { target: 'tab-chunks', hold: 700 },
  { target: 'tab-verbs', hold: 700 },
  { target: 'tab-dialogs', hold: 700 },
  { target: 'tab-cases', hold: 800 },
  { click: true, hold: 600 },
  { set: { scene: 'setup' }, target: 'mode', hold: 1200 },
  { target: 'count', hold: 1000 },
  { target: 'pool', hold: 1600 },
  { set: { scene: 'filter' }, target: 'case-D', hold: 2400 },
  { click: true, set: { caseD: true }, hold: 800 },
  { target: 'rules', hold: 800 },
  { click: true, set: { rulesOpen: true }, hold: 800 },
  { target: 'rule', hold: 800 },
  { click: true, set: { rule: true }, hold: 1000 },
  { target: 'start', hold: 800 },
  { click: true, hold: 500 },
  { set: { scene: 'task' }, target: 'home', hold: 1000 },
  { set: { typed: true }, target: 'answer', hold: 1200 },
  { click: true, set: { answered: true }, hold: 1500 },
  { target: 'rule-box', hold: 3000 },
  { set: { scene: 'summary' }, target: 'retry', hold: 2600 },
  { target: 'nav-stats', hold: 900 },
  { click: true, hold: 500 },
  { set: { scene: 'stats' }, target: 'home', hold: 800 },
  { target: 'weak', hold: 1800 },
  { click: true, hold: 500 },
  // «Тренировать» открывает форму подхода с этим правилом (CasesTrain: preset из presetFromTag)
  { set: { preset: true, rulesOpen: false }, target: 'rules', hold: 2600 },
  { target: 'start', hold: 1400 },
];

/** Состояние макета на шаге i — свёртка всех `set` до него (чтобы можно было прыгать по сценам). */
function stateAt(i: number): DemoState {
  return STEPS.slice(0, i + 1).reduce<DemoState>((s, st) => ({ ...s, ...st.set }), START);
}
function targetAt(i: number): string {
  for (let k = i; k >= 0; k--) if (STEPS[k].target) return STEPS[k].target!;
  return 'home';
}
const firstStep = (sc: Scene) => STEPS.findIndex((_, i) => stateAt(i).scene === sc);
const lastStep = (sc: Scene) => STEPS.length - 1 - [...STEPS].reverse().findIndex((_, k) => stateAt(STEPS.length - 1 - k).scene === sc);

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export function DemoReel() {
  const [reduced] = useState(reducedMotion);
  const [playing, setPlaying] = useState(!reduced);
  const [visible, setVisible] = useState(false);
  const [i, setI] = useState(() => (reduced ? lastStep('pick') : 0));
  const frame = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [shift, setShift] = useState(0);

  const state = stateAt(i);
  const step = STEPS[i];
  const screen =
    state.scene === 'pick' || state.scene === 'setup' || state.scene === 'filter' || state.preset ? 'train' : state.scene;

  // крутим, только пока макет на экране
  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const id = window.setTimeout(() => setI((k) => (k + 1) % STEPS.length), step.hold);
    return () => window.clearTimeout(id);
  }, [i, playing, visible, step.hold]);

  // курсор — к центру цели (меряем после отрисовки: тексты на двух языках разной длины)
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const pg = page.current;
    if (!pg) return;
    const measure = () => {
      const fr = f.getBoundingClientRect();
      const pr = pg.getBoundingClientRect();
      const id = targetAt(i);
      const el = id === 'home' ? null : pg.querySelector<HTMLElement>(`[data-demo="${id}"]`);
      if (!el) {
        setShift(0);
        return setCursor({ x: fr.width * 0.82, y: fr.height * 0.82 });
      }
      const r = el.getBoundingClientRect();
      // координата в странице макета не зависит от текущего сдвига
      const y = r.top - pr.top + r.height * 0.6;
      // «прокрутка» — сдвиг страницы трансформацией так, чтобы цель была видна (offsetHeight сдвиг не учитывает)
      const max = Math.max(0, pg.offsetHeight - f.clientHeight);
      const shift = Math.min(max, Math.max(0, y - f.clientHeight * 0.6));
      setShift(shift);
      setCursor({ x: r.left - fr.left + r.width * 0.55, y: y - shift });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [i]);

  const captions: Record<Scene, string> = {
    pick: t({ ru: 'Выбери модуль — вкладки в «Тренировке»', pl: 'Wybierz moduł — zakładki w «Treningu»' }),
    setup: t({
      ru: 'Настрой подход: режимы, число вопросов и какие задания брать',
      pl: 'Ustaw serię: tryby, liczbę pytań i jakie zadania brać',
    }),
    filter: t({
      ru: 'Ничего не выбрано — тренируешь всё; хочешь подтянуть конкретное — выбери падеж и правило',
      pl: 'Nic nie wybrano — ćwiczysz wszystko; chcesz podciągnąć coś konkretnego — wybierz przypadek i regułę',
    }),
    task: t({ ru: 'Отвечай — и сразу видишь правило', pl: 'Odpowiadaj — i od razu widzisz regułę' }),
    summary: t({ ru: 'Итог: ошибки можно повторить сразу', pl: 'Podsumowanie: błędy możesz od razu powtórzyć' }),
    stats: t({
      ru: 'В «Статистике» — слабые места: «Тренировать» откроет подход с уже выбранным правилом',
      pl: 'W «Statystykach» — słabe punkty: «Ćwicz» otworzy serię z już wybraną regułą',
    }),
  };

  const jump = (sc: Scene) => setI(playing ? firstStep(sc) : lastStep(sc));

  return (
    <figure className="space-y-3">
      <div
        ref={frame}
        aria-hidden
        className="pointer-events-none relative h-96 select-none overflow-hidden sm:h-80 rounded-xl border border-slate-200 bg-slate-50 shadow-sm"
      >
        <div
          ref={page}
          className="motion-safe:transition-transform motion-safe:duration-700"
          style={{ transform: `translateY(${-shift}px)` }}
        >
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
            <ParrotIcon className="size-5" />
            <Wordmark className="text-sm" />
            {[
              { id: 'train', label: t({ ru: 'Тренировка', pl: 'Trening' }) },
              { id: 'stats', label: t({ ru: 'Статистика', pl: 'Statystyki' }) },
              { id: 'rules', label: t({ ru: 'Справочник', pl: 'Kompendium' }) },
            ].map((n, k) => (
              <span
                key={n.id}
                data-demo={`nav-${n.id}`}
                className={`${k === 0 ? 'ml-3 ' : ''}border-b-2 text-xs ${
                  (screen === 'stats') === (n.id === 'stats') && n.id !== 'rules'
                    ? 'border-brand-600 font-medium'
                    : 'border-transparent text-slate-400'
                }`}
              >
                {n.label}
              </span>
            ))}
          </div>

          {/* «Выбери модуль», «Настрой подход» и выбор правил — один и тот же экран, меняется только подпись */}
          <div key={screen} className="p-4 text-sm motion-safe:animate-fade-in">
            {screen === 'train' && <TrainScene state={state} />}
            {state.scene === 'task' && <TaskScene typed={state.typed} answered={state.answered} />}
            {state.scene === 'summary' && <SummaryScene />}
            {screen === 'stats' && <StatsScene />}
          </div>
        </div>

        {cursor && !reduced && (
          <>
            {step.click && (
              <span
                key={i}
                className="absolute size-8 animate-demo-click rounded-full border-2 border-brand-500"
                style={{ left: cursor.x, top: cursor.y }}
              />
            )}
            <svg
              viewBox="0 0 16 22"
              className="absolute left-0 top-0 h-6 w-[18px] drop-shadow transition-transform duration-[650ms] ease-[cubic-bezier(.4,0,.2,1)]"
              style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}
            >
              <path d="M1 1 L1 17 L5.5 13 L8.5 20 L11 19 L8 12 L14 12 Z" fill="white" stroke="#0f172a" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
          </>
        )}
      </div>

      <figcaption className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5" role="group" aria-label={t({ ru: 'Шаги демо', pl: 'Kroki demo' })}>
          {SCENES.map((sc, k) => (
            <button
              key={sc}
              type="button"
              onClick={() => jump(sc)}
              aria-current={state.scene === sc ? 'step' : undefined}
              aria-label={`${k + 1}. ${captions[sc]}`}
              className={`flex size-7 items-center justify-center rounded-full text-xs font-medium transition ${
                state.scene === sc ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              {k + 1}
            </button>
          ))}
        </div>
        <span className="order-first w-full text-sm text-slate-700 sm:order-none sm:w-auto sm:flex-1">{captions[state.scene]}</span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="ml-auto rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 hover:border-slate-300"
        >
          {playing ? t({ ru: '⏸ Пауза', pl: '⏸ Pauza' }) : t({ ru: '▶ Смотреть', pl: '▶ Odtwórz' })}
        </button>
      </figcaption>
    </figure>
  );
}

const chip = (on: boolean) =>
  `rounded-full border px-2 py-0.5 text-[11px] ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700'}`;

/** Копия /train/cases: вкладки модулей (`ui/ModuleTabs.tsx`) и форма подхода (`cases/ui/SetupForm.tsx`). */
function TrainScene({ state }: { state: DemoState }) {
  const settings: SessionSettings = {
    ...DEFAULT_SETTINGS,
    cases: !state.preset && state.caseD ? ['D'] : [],
    rules: state.preset ? [WEAK_RULE] : state.rule ? [RULE_ID] : [],
  };
  // числа — настоящие, как у нового пользователя (без истории ответов)
  const counts = poolCounts(bank, settings);
  const poolCount = (p: SessionSettings['pool']) => countAvailable(bank, effectiveSettings({ ...settings, pool: p }));
  const hardTotal = hardWordsAvailable(bank, settings, NO_WORDS).total;
  const available = countAvailable(bank, settings);
  const withData = new Set(bank.sentences.flatMap((x) => x.slots.map((sl) => sl.rule)));
  const visibleRules = rules.filter(
    (r) => withData.has(r.id) && (settings.cases.length === 0 || r.cases.some((c) => settings.cases.includes(c))),
  );
  const ruleGroups = CASES.map((c) => ({ case: c, rules: visibleRules.filter((r) => r.cases[0] === c) })).filter(
    (g) => g.rules.length > 0,
  );
  const modeCards = [
    ...CASES_MODES.filter((m) => !m.extra).map((m) => ({ id: m.id as string, title: m.title, hint: m.hint, on: settings.modes.includes(m.id) })),
    {
      id: 'two-phase',
      title: t({ ru: 'Две фазы', pl: 'Dwie fazy' }),
      hint: t({
        ru: 'Сначала выбери форму, потом впиши сам — те же предложения',
        pl: 'Najpierw wybierz formę, potem wpisz ją sam — te same zdania',
      }),
      on: false,
    },
  ];
  const ruleTitle = rulesById.get(settings.rules[0] ?? '')?.title ?? '';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {MODULES.map((m) => (
          <span
            key={m.id}
            data-demo={`tab-${m.id}`}
            className={`-mb-px flex items-center gap-1 border-b-2 px-2.5 py-1.5 text-xs ${
              m.id === 'cases' ? 'border-brand-600 font-medium text-slate-900' : 'border-transparent text-slate-500'
            }`}
          >
            <span>{m.emoji}</span>
            {m.title}
          </span>
        ))}
      </div>
      <div className="text-base font-bold">{t({ ru: 'Новый подход', pl: 'Nowa seria' })}</div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-xs text-slate-500">
          <span>
            <span className="font-medium">{t({ ru: 'Режимы', pl: 'Tryby' })}</span>{' '}
            {t({
              ru: '(можно несколько — будут вперемешку; «Две фазы» — отдельно)',
              pl: '(można kilka — będą na przemian; „Dwie fazy” — osobno)',
            })}
          </span>
          <span className="shrink-0 text-brand-700">{t({ ru: 'Все режимы', pl: 'Wszystkie tryby' })}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {modeCards.map((m) => (
            <span
              key={m.id}
              data-demo={m.id === settings.modes[0] ? 'mode' : undefined}
              className={`flex gap-1.5 rounded-lg border p-2 ${m.on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'}`}
            >
              <span
                className={`mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded border text-[9px] ${
                  m.on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                {m.on && '✓'}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium">{m.title}</span>
                <span className="hidden text-[10px] leading-tight text-slate-500 sm:block">{m.hint}</span>
              </span>
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
          <span className="font-medium text-slate-700">{t({ ru: 'Дополнительные режимы', pl: 'Dodatkowe tryby' })}</span>
          <span className="text-slate-400">▾</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-medium text-slate-500">{t({ ru: 'Количество вопросов', pl: 'Liczba pytań' })}</div>
        <div className="flex gap-1.5">
          {[10, 20, 30].map((n) => (
            <span key={n} data-demo={n === settings.count ? 'count' : undefined} className={chip(n === settings.count)}>
              {n}
            </span>
          ))}
        </div>
      </div>

      <div data-demo="pool" className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">{t({ ru: 'Какие задания', pl: 'Jakie zadania' })}</span>
          <span className="text-[10px] text-slate-400">
            {t({ ru: 'прогресс', pl: 'postępy' })}: {SKILL_LABELS[skillOfMode(settings.modes[0])]}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {POOL_CHOICES.map((p) => (
            <span key={p.id} className={chip(settings.pool === p.id)}>
              {p.title} <span className="opacity-70">{p.id === 'hard' ? hardTotal : poolCount(p.id)}</span>
            </span>
          ))}
        </div>
        <p className="text-[10px] text-slate-500">{POOL_CHOICES.find((p) => p.id === settings.pool)?.hint}</p>
        <ProgressBar counts={counts} />
      </div>

      {state.scene === 'filter' && (
        // пометка демо, а не часть формы: в приложении её нет (там — «(ничего не выбрано — все)»)
        <div className="flex gap-1.5 rounded-md border border-dashed border-beak-500 bg-beak-300/40 px-2 py-1.5 text-[11px] text-slate-800">
          <span>💡</span>
          <span>
            {t({
              ru: 'Ничего не выбрано в «Падежах» и «Правилах» — тренируешь все падежи и все правила. Выбери, чтобы сузить.',
              pl: 'Nic nie wybrano w «Przypadkach» i «Regułach» — ćwiczysz wszystkie przypadki i reguły. Wybierz, żeby zawęzić.',
            })}
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-xs text-slate-500">
          <span className="font-medium">{t({ ru: 'Падежи', pl: 'Przypadki' })}</span>{' '}
          {t({ ru: '(ничего не выбрано — все)', pl: '(nic nie wybrano — wszystkie)' })}
        </div>
        <div className="flex flex-wrap gap-1">
          {CASES.map((c) => (
            <span key={c} data-demo={`case-${c}`} className={chip(settings.cases.includes(c))}>
              {CASE_LABELS[c].pl}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs text-slate-500">
          <span className="font-medium">{t({ ru: 'Части речи', pl: 'Części mowy' })}</span>{' '}
          {t({ ru: '(ничего не выбрано — все)', pl: '(nic nie wybrano — wszystkie)' })}
        </div>
        <div className="flex flex-wrap gap-1">
          {[...POS_FILTERS, PAIRS_FILTER].map((p) => (
            <span key={p.id} className={chip(false)}>
              {p.title}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div data-demo="rules" className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
          <span>
            <span className="font-medium text-slate-700">{t({ ru: 'Правила', pl: 'Reguły' })}</span>
            <span className="text-slate-500"> · {settings.rules.length ? ruleTitle : t({ ru: 'все', pl: 'wszystkie' })}</span>
          </span>
          <span className={`text-slate-400 ${state.rulesOpen ? 'rotate-180' : ''}`}>▾</span>
        </div>
        {state.rulesOpen && (
          <div className="space-y-2 border-t border-slate-100 px-2.5 py-2">
            {ruleGroups.map((g) => (
              <div key={g.case} className="space-y-1">
                <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{CASE_LABELS[g.case].pl}</div>
                <div className="flex flex-wrap gap-1">
                  {g.rules.map((r) => (
                    <span key={r.id} data-demo={r.id === RULE_ID ? 'rule' : undefined} className={chip(settings.rules.includes(r.id))}>
                      {r.title}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {settings.rules.length > 0 && (
              <div className="text-[11px] text-slate-500">{t({ ru: 'Сбросить выбор правил', pl: 'Wyczyść wybór reguł' })}</div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-slate-400 bg-white" />
          {t({ ru: 'Только исключения', pl: 'Tylko wyjątki' })}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="text-slate-500">{t({ ru: 'Число', pl: 'Liczba' })}:</span>
          <span className="inline-flex overflow-hidden rounded border border-slate-300">
            {NUMBER_FILTERS.map((f) => (
              <span key={f.id} className={`px-1.5 py-0.5 ${settings.number === f.id ? 'bg-brand-600 text-white' : 'bg-white'}`}>
                {f.title}
              </span>
            ))}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-200 pt-3">
        <span data-demo="start" className="rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-medium text-white">
          {t({ ru: 'Начать', pl: 'Zacznij' })}
        </span>
        <span className="text-[11px] text-slate-500">
          {t({
            ru: `Доступно заданий: ${available}${available < settings.count ? ` — подход будет из ${available}` : ''}`,
            pl: `Dostępnych zadań: ${available}${available < settings.count ? ` — seria będzie z ${available}` : ''}`,
          })}
        </span>
      </div>
    </div>
  );
}

/** Копия задания «Впиши форму» (`cases/ui/Session.tsx`, `modes/TypeForm.tsx`, `ui/TypeAnswer.tsx`) и обратной связи (`ui/Feedback.tsx`). */
function TaskScene({ typed, answered }: { typed: boolean; answered: boolean }) {
  if (!SAMPLE) return null;
  const slot = SAMPLE.slots[0];
  const [before, after] = SAMPLE.text.split('{0}');
  const rule = rulesById.get(slot.rule);
  const trig = slot.trigger.word;
  // после ответа предлог подсвечивается, как в SentenceView
  const mark = (txt: string) => {
    if (!answered) return txt;
    const k = txt.lastIndexOf(trig);
    if (k < 0) return txt;
    return (
      <>
        {txt.slice(0, k)}
        <mark className="rounded bg-amber-200 px-0.5">{trig}</mark>
        {txt.slice(k + trig.length)}
      </>
    );
  };
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>{t({ ru: 'Вопрос 1 из 10', pl: 'Pytanie 1 z 10' })}</span>
          <span className="flex gap-3">
            <span>
              {t({ ru: 'Верно', pl: 'Dobrze' })}: {answered ? 1 : 0}
            </span>
            <span>{t({ ru: 'Завершить', pl: 'Zakończ' })}</span>
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-[10%] bg-brand-600" />
        </div>
      </div>
      <div className="text-lg">
        {mark(before)}
        {answered ? (
          <b className="text-emerald-700">{slot.answer}</b>
        ) : (
          <span className="inline-block min-w-16 border-b-2 border-slate-400 text-center text-sm text-slate-400">{slot.lemma}</span>
        )}
        {after}
      </div>
      <div className="text-xs text-slate-500">
        {t({ ru: 'Напиши нужную форму слова', pl: 'Napisz właściwą formę słowa' })} <b>{slot.lemma}</b>
        <span className="ml-1 rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-600">{NUMBER_LABELS[slot.number]}</span>
      </div>
      <div className="flex gap-1.5">
        <span
          className={`min-w-0 flex-1 rounded-lg border-2 px-2.5 py-1 text-sm ${
            answered ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'
          }`}
        >
          {typed || answered ? slot.answer : <span className="text-slate-400">{t({ ru: 'Введи форму…', pl: 'Wpisz formę…' })}</span>}
        </span>
        <span
          data-demo="answer"
          className={`flex items-center rounded-lg px-3 text-xs font-medium text-white ${answered ? 'bg-slate-300' : 'bg-slate-900'}`}
        >
          {t({ ru: 'Проверить', pl: 'Sprawdź' })}
        </span>
      </div>
      {answered && (
        <div className="space-y-1.5 rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs motion-safe:animate-fade-in">
          <div className="font-semibold text-emerald-700">{t({ ru: '✓ Верно', pl: '✓ Dobrze' })}</div>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-3">
            <dt className="text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}</dt>
            <dd>
              <b>{slot.answer}</b> — {caseName(slot.case)}, {NUMBER_LABELS[slot.number]}
              <span className="text-slate-500"> · {t({ ru: `от «${slot.lemma}»`, pl: `od „${slot.lemma}”` })}</span>
            </dd>
            <dt className="text-slate-500">{t({ ru: 'Почему', pl: 'Dlaczego' })}</dt>
            <dd>
              {TRIGGER_LABELS[slot.trigger.type]} <mark className="rounded bg-amber-200 px-1">{trig}</mark>
            </dd>
            <dt className="text-slate-500">{t({ ru: 'Перевод', pl: 'Tłumaczenie' })}</dt>
            <dd>{SAMPLE.translation}</dd>
          </dl>
          {rule && (
            <div className="rounded bg-white/70 p-1.5">
              <div data-demo="rule-box" className="font-medium">
                {rule.title}
              </div>
              <p className="text-slate-600">{rule.explanation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Ошибка в итоге — настоящее предложение и дистрактор из банка (verb_na_loc-010: Nie oszczędzaj na lekarstwach). */
const MISTAKE = sentences.find((x) => x.id === 'verb_na_loc-010');

/**
 * Копия итога подхода падежей (`cases/ui/Summary.tsx`): плитки, список ошибок, кнопки.
 * Числа в плитках — пример: 10 вопросов, одна ошибка.
 */
function SummaryScene() {
  const stats = [
    { label: t({ ru: 'Точность', pl: 'Trafność' }), value: '90%' },
    { label: t({ ru: 'Верно', pl: 'Dobrze' }), value: '9 / 10' },
    { label: t({ ru: 'Среднее время', pl: 'Średni czas' }), value: `4.2 ${t({ ru: 'с', pl: 's' })}` },
  ];
  const slot = MISTAKE?.slots[0];
  return (
    <div className="space-y-2.5">
      <div className="text-base font-bold">{t({ ru: 'Итог подхода', pl: 'Podsumowanie serii' })}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {stats.map((st) => (
          <div key={st.label} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
            <div className="text-[10px] text-slate-500">{st.label}</div>
            <div className="font-semibold">{st.value}</div>
          </div>
        ))}
      </div>
      {MISTAKE && slot && (
        <div className="space-y-1">
          <div className="text-xs font-semibold">{t({ ru: 'Ошибки', pl: 'Błędy' })}</div>
          <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs">
            <div>{MISTAKE.text.replace('{0}', slot.answer)}</div>
            <div>
              <s className="text-rose-600">{slot.distractors[0].form}</s> → <b className="text-emerald-700">{slot.answer}</b>
              <span className="text-slate-500"> · {rulesById.get(slot.rule)?.title}</span>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span data-demo="retry" className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white">
          {t({ ru: 'Повторить ошибки', pl: 'Powtórz błędy' })} (1)
        </span>
        <span className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium">
          {t({ ru: 'Ещё подход', pl: 'Jeszcze jedna seria' })}
        </span>
        <span className="px-2 text-xs text-slate-600">{t({ ru: 'Другие настройки', pl: 'Inne ustawienia' })}</span>
      </div>
    </div>
  );
}

/**
 * Копия фрагмента статистики падежей (`pages/StatsPage.tsx`, `cases/ui/CasesStats.tsx`): вкладки и карточка
 * «Слабые места». Строки — настоящие названия правил и падежей; проценты и числа ответов — пример.
 */
function StatsScene() {
  const weak = [
    { tag: `rule:${WEAK_RULE}`, correct: 5, total: 11 },
    { tag: 'case:C', correct: 7, total: 12 },
    { tag: `rule:${RULE_ID}`, correct: 8, total: 13 },
  ];
  return (
    <div className="space-y-3">
      <div className="text-base font-bold">{t({ ru: 'Статистика', pl: 'Statystyki' })}</div>
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {MODULES.map((m) => (
          <span
            key={m.id}
            className={`-mb-px flex items-center gap-1 border-b-2 px-2.5 py-1.5 text-xs ${
              m.id === 'cases' ? 'border-brand-600 font-medium text-slate-900' : 'border-transparent text-slate-500'
            }`}
          >
            <span>{m.emoji}</span>
            {m.title}
          </span>
        ))}
      </div>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
        <div>
          <div className="text-sm font-semibold">{t({ ru: 'Слабые места', pl: 'Słabe punkty' })}</div>
          <div className="text-[11px] text-slate-500">
            {t({
              ru: 'Худшая точность среди категорий, где не меньше 5 ответов',
              pl: 'Najniższa trafność wśród kategorii z co najmniej 5 odpowiedziami',
            })}
          </div>
        </div>
        <ul className="divide-y divide-slate-100">
          {weak.map((w, k) => (
            <li key={w.tag} className="flex items-center justify-between gap-3 py-1.5 text-xs">
              <span>
                <span className="font-medium">{tagLabel(w.tag)}</span>
                <span className="text-slate-500">
                  {' '}
                  · {Math.round((w.correct / w.total) * 100)}% ({w.correct} {t({ ru: 'из', pl: 'z' })} {w.total})
                </span>
              </span>
              <span
                data-demo={k === 0 ? 'weak' : undefined}
                className="shrink-0 rounded-lg border border-brand-600 px-2 py-0.5 text-brand-700"
              >
                {t({ ru: 'Тренировать', pl: 'Ćwicz' })}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
