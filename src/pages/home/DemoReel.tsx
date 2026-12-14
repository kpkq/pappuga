import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MODULES } from '../../modules/registry';
import { CASES_MODES, DEFAULT_SETTINGS } from '../../modules/cases/exercises';
import { rulesById, sentences } from '../../modules/cases/data';
import { caseName, NUMBER_LABELS, TRIGGER_LABELS } from '../../modules/cases/labels';
import { ParrotIcon, Wordmark } from '../../ui/Brand';
import { t } from '../../core/i18n';

// Анимированный макет вместо гифки (SPEC §17): уменьшенная копия настоящих экранов, по ней ходит курсор.
// Подписи — те же строки, что в настоящих экранах; задание, перевод, правило — из данных.
// Это картинка: aria-hidden, без фокуса и нажатий; скринридеру — только подпись.

type Scene = 'pick' | 'setup' | 'task' | 'summary';
const SCENES: Scene[] = ['pick', 'setup', 'task', 'summary'];

interface DemoState {
  scene: Scene;
  answered: boolean;
  /** макет прокручен вниз — как если бы страницу пролистали к правилу */
  scrolled: boolean;
}

interface Step {
  set?: Partial<DemoState>;
  /** data-demo элемента, к которому едет курсор; без него курсор стоит на месте */
  target?: string;
  click?: boolean;
  /** сколько ждать до следующего шага, мс */
  hold: number;
}

const START: DemoState = { scene: 'pick', answered: false, scrolled: false };

// /train открывается на «Падежах» с настройками по умолчанию («Выбери форму», 10 вопросов):
// курсор показывает вкладки, режимы и число вопросов и нажимает «Начать».
const STEPS: Step[] = [
  { set: START, target: 'home', hold: 800 },
  { target: 'tab-chunks', hold: 700 },
  { target: 'tab-verbs', hold: 700 },
  { target: 'tab-dialogs', hold: 700 },
  { target: 'tab-cases', hold: 800 },
  { click: true, hold: 600 },
  { set: { scene: 'setup' }, target: 'mode', hold: 1100 },
  { target: 'count', hold: 1000 },
  { target: 'start', hold: 700 },
  { click: true, hold: 500 },
  { set: { scene: 'task' }, hold: 900 },
  { target: 'answer', hold: 1000 },
  { click: true, set: { answered: true }, hold: 1500 },
  { set: { scrolled: true }, target: 'rule', hold: 3200 },
  { set: { scene: 'summary', scrolled: false }, target: 'retry', hold: 3200 },
];

/** Пример задания — настоящее предложение из банка (prep_gen-001: Idę do sklepu po chleb). */
const SAMPLE = sentences.find((x) => x.id === 'prep_gen-001');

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
  const screen = state.scene === 'pick' || state.scene === 'setup' ? 'train' : state.scene;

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
      // «прокрутка» макета — сдвиг страницы трансформацией (offsetHeight трансформацию не учитывает)
      const shift = stateAt(i).scrolled ? Math.max(0, pg.offsetHeight - f.clientHeight) : 0;
      setShift(shift);
      const fr = f.getBoundingClientRect();
      const pr = pg.getBoundingClientRect();
      const id = targetAt(i);
      const el = pg.querySelector<HTMLElement>(`[data-demo="${id}"]`);
      if (id === 'home' || !el) return setCursor({ x: fr.width * 0.82, y: fr.height * 0.82 });
      const r = el.getBoundingClientRect();
      // координата в странице макета не зависит от текущего сдвига; на экране — минус итоговый сдвиг
      setCursor({ x: r.left - fr.left + r.width * 0.55, y: r.top - pr.top - shift + r.height * 0.6 });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [i]);

  const captions: Record<Scene, string> = {
    pick: t({ ru: 'Выбери модуль — вкладки в «Тренировке»', pl: 'Wybierz moduł — zakładki w «Treningu»' }),
    setup: t({ ru: 'Настрой подход: режимы и число вопросов', pl: 'Ustaw serię: tryby i liczbę pytań' }),
    task: t({ ru: 'Отвечай — и сразу видишь правило', pl: 'Odpowiadaj — i od razu widzisz regułę' }),
    summary: t({ ru: 'Итог: ошибки можно повторить сразу', pl: 'Podsumowanie: błędy możesz od razu powtórzyć' }),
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
            <span className="ml-3 border-b-2 border-brand-600 text-xs font-medium">{t({ ru: 'Тренировка', pl: 'Trening' })}</span>
            <span className="text-xs text-slate-400">{t({ ru: 'Статистика', pl: 'Statystyki' })}</span>
            <span className="text-xs text-slate-400">{t({ ru: 'Справочник', pl: 'Kompendium' })}</span>
          </div>

          {/* «Выбери модуль» и «Настрой подход» — один и тот же экран, меняется только подпись */}
          <div key={screen} className="p-4 text-sm motion-safe:animate-fade-in">
            {screen === 'train' && <TrainScene />}
            {state.scene === 'task' && <TaskScene answered={state.answered} />}
            {state.scene === 'summary' && <SummaryScene />}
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

/** Копия /train/cases: вкладки модулей (`ui/ModuleTabs.tsx`) и начало формы подхода (`cases/ui/SetupForm.tsx`). */
function TrainScene() {
  const modes = CASES_MODES.slice(0, 3);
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
        <div className="text-xs font-medium text-slate-500">{t({ ru: 'Режимы', pl: 'Tryby' })}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {modes.map((m) => {
            const on = DEFAULT_SETTINGS.modes.includes(m.id);
            return (
              <span
                key={m.id}
                data-demo={m.id === 'choose-form' ? 'mode' : undefined}
                className={`flex gap-1.5 rounded-lg border p-2 ${on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'}`}
              >
                <span
                  className={`mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded border text-[9px] ${
                    on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {on && '✓'}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-medium">{m.title}</span>
                  <span className="hidden text-[10px] leading-tight text-slate-500 sm:block">{m.hint}</span>
                </span>
              </span>
            );
          })}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-slate-500">{t({ ru: 'Количество вопросов', pl: 'Liczba pytań' })}</div>
        <div className="flex gap-1.5">
          {[10, 20, 30].map((n) => (
            <span
              key={n}
              data-demo={n === DEFAULT_SETTINGS.count ? 'count' : undefined}
              className={`rounded-lg border px-2.5 py-1 text-xs ${
                n === DEFAULT_SETTINGS.count ? 'border-brand-600 bg-brand-50 font-medium text-brand-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      </div>
      <span data-demo="start" className="inline-block rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-medium text-white">
        {t({ ru: 'Начать', pl: 'Zacznij' })}
      </span>
    </div>
  );
}

/** Копия задания «Выбери форму» (`cases/ui/Session.tsx`, `modes/ChooseForm.tsx`) и обратной связи (`ui/Feedback.tsx`). */
function TaskScene({ answered }: { answered: boolean }) {
  if (!SAMPLE) return null;
  const slot = SAMPLE.slots[0];
  // в приложении варианты перемешаны; здесь — один из возможных порядков
  const [d0, ...ds] = slot.distractors.map((d) => d.form);
  const options = [d0, slot.answer, ...ds];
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
          <span className="inline-block w-16 border-b-2 border-slate-400">&nbsp;</span>
        )}
        {after}
      </div>
      <div className="text-xs text-slate-500">
        {t({ ru: 'Вставь нужную форму слова', pl: 'Wstaw właściwą formę słowa' })} <b>{slot.lemma}</b>
        <span className="ml-1 rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-600">{NUMBER_LABELS[slot.number]}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((o, k) => (
          <span
            key={o}
            data-demo={o === slot.answer ? 'answer' : undefined}
            className={`flex items-center gap-2 rounded-lg border-2 px-2 py-1 text-xs ${
              !answered
                ? 'border-slate-200 bg-white'
                : o === slot.answer
                  ? 'border-emerald-500 bg-emerald-50'
                  : 'border-slate-200 bg-white opacity-50'
            }`}
          >
            <span className="text-[10px] text-slate-400">{k + 1}</span>
            {o}
          </span>
        ))}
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
              <div data-demo="rule" className="font-medium">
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
