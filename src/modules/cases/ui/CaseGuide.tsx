import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { guide, sentences } from '../data';
import { CASE_LABELS } from '../labels';
import { situationAnchor } from '../guideLink';
import { CASES, type Case, type GuideItem, type GuidePrepUse } from '../types';
import { t } from '../../../core/i18n';

// Гайд «Как выбрать падеж» (SPEC §10, этап 9a): «Пошагово» и «Предлоги» во вкладке «Как выбрать»,
// ситуации-сигналы — на странице каждого падежа (CaseSituations).

export const GUIDE_VIEWS = ['steps', 'preps'] as const;
export type GuideView = (typeof GUIDE_VIEWS)[number];

const VIEW_LABELS: Record<GuideView, { ru: string; pl: string }> = {
  steps: { ru: 'Пошагово', pl: 'Krok po kroku' },
  preps: { ru: 'Предлоги', pl: 'Przyimki' },
};

/** Для поиска: регистр и польская/русская диакритика не важны (korzystac найдёт korzystać). */
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const itemText = (it: GuideItem) =>
  norm([it.signal, it.explanation, ...it.examples.flatMap((e) => [e.pl, e.ru])].join(' '));
const useText = (prep: string, u: GuidePrepUse) => norm(`${prep} ${u.meaning} ${u.example}`);

let ruleCounts: Map<string, number> | undefined;
const countByRule = () => {
  if (!ruleCounts) {
    ruleCounts = new Map();
    for (const s of sentences) for (const sl of s.slots) ruleCounts.set(sl.rule, (ruleCounts.get(sl.rule) ?? 0) + 1);
  }
  return ruleCounts;
};

const tileClass = (on: boolean) =>
  `rounded-lg border px-1 py-1.5 text-center transition ${
    on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
  }`;

/** Сетка выбора падежа: польское название + вопрос; последняя плитка — сводная таблица (active не задан). */
export function CasePicker({ active, onPick, onSummary }: { active?: Case; onPick: (c: Case) => void; onSummary: () => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" aria-label={t({ ru: 'Выбор падежа', pl: 'Wybór przypadku' })}>
      {CASES.map((c) => (
        <button key={c} onClick={() => onPick(c)} aria-pressed={c === active} className={tileClass(c === active)}>
          <div className="truncate text-[13px] font-semibold">{CASE_LABELS[c].pl}</div>
          <div className="truncate text-[11px] text-slate-500">{CASE_LABELS[c].question}</div>
        </button>
      ))}
      <button onClick={onSummary} aria-pressed={!active} className={tileClass(!active)}>
        <div className="truncate text-[13px] font-semibold">{t({ ru: 'Сводка', pl: 'Przegląd' })}</div>
        <div className="truncate text-[11px] text-slate-500">{t({ ru: 'все падежи', pl: 'wszystkie' })}</div>
      </button>
    </div>
  );
}

/** Ситуации-сигналы падежа (раздел «Когда ставить» на странице падежа); highlight — id ситуации из ссылки обратной связи. */
export function CaseSituations({ c, items, highlight }: { c: Case; items?: GuideItem[]; highlight?: string }) {
  const gc = guide.cases.find((x) => x.case === c);
  if (!gc) return null;
  return (
    <div className="space-y-3">
      {(items ?? gc.items).map((it) => (
        <ItemCard key={it.id} it={it} highlighted={it.id === highlight} />
      ))}
    </div>
  );
}

/** Краткое описание падежа из гайда. */
export const caseGuideSummary = (c: Case) => guide.cases.find((x) => x.case === c)?.summary ?? '';

interface Props {
  view: GuideView;
  onView: (view: GuideView) => void;
  /** Открыть страницу падежа */
  onOpenCase: (c: Case) => void;
}

export function CaseGuide({ view, onView, onOpenCase }: Props) {
  const [q, setQ] = useState('');
  const query = norm(q.trim());
  const top = useRef<HTMLDivElement>(null);

  const go = (v: GuideView) => {
    onView(v);
    // Если переключатель ушёл вверх за экран — вернуть его в поле зрения
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  };

  return (
    <article className="space-y-5">
      <p className="text-sm text-slate-600">
        {t({
          ru: 'Как понять, какой падеж нужен. Начни с «Пошагово»; если перед словом предлог с несколькими падежами — смотри «Предлоги». Все ситуации одного падежа — на его странице в разделе «Падежи».',
          pl: 'Jak rozpoznać, jakiego przypadku potrzeba. Zacznij od «Krok po kroku»; jeśli przed słowem stoi przyimek z kilkoma przypadkami — zajrzyj do «Przyimków». Wszystkie sytuacje jednego przypadku — na jego stronie w dziale «Przypadki».',
        })}
      </p>
      <div ref={top} className="scroll-mt-4 space-y-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t({ ru: 'Найти: o, czekać, через, разница…', pl: 'Szukaj: o, czekać, przez, różnica…' })}
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2"
          aria-label={t({ ru: 'Поиск по гайду', pl: 'Wyszukiwanie w przewodniku' })}
        />
        {!query && (
          <div role="tablist" className="flex w-full max-w-xs rounded-lg border border-slate-300 bg-white p-1">
            {GUIDE_VIEWS.map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => go(v)}
                className={`flex-1 rounded-md px-2 py-1.5 text-sm font-medium transition ${
                  view === v ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t(VIEW_LABELS[v])}
              </button>
            ))}
          </div>
        )}
      </div>

      {query ? (
        <SearchResults query={query} onOpenCase={onOpenCase} />
      ) : view === 'steps' ? (
        <StepsView onOpenCase={onOpenCase} />
      ) : (
        <PrepsView onOpenCase={onOpenCase} />
      )}
    </article>
  );
}

/** Ссылка на падеж: открывает его страницу. */
function CaseLink({ c, onOpen }: { c: Case; onOpen: (c: Case) => void }) {
  return (
    <button onClick={() => onOpen(c)} className="font-medium whitespace-nowrap text-brand-700 hover:underline">
      → {CASE_LABELS[c].pl}
    </button>
  );
}

function StepsView({ onOpenCase }: { onOpenCase: (c: Case) => void }) {
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-600">
        {t({ ru: 'Задавай вопросы по порядку — первый подходящий ответ и даёт падеж.', pl: 'Zadawaj pytania po kolei — pierwsza pasująca odpowiedź daje przypadek.' })}
      </p>
      <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {guide.steps.map((st, i) => (
          <li key={st.question} className="flex gap-3 p-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
              {i + 1}
            </span>
            <div className="min-w-0 space-y-1">
              <div className="font-medium">{st.question}</div>
              <p className="text-sm text-slate-600">{st.answer}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                {st.cases.map((c) => (
                  <CaseLink key={c} c={c} onOpen={onOpenCase} />
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

type Prep = (typeof guide.prepositions)[number];

function PrepCards({ preps, onOpenCase }: { preps: Prep[]; onOpenCase: (c: Case) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {preps.map((p) => (
        <div key={p.prep} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 text-lg font-bold text-brand-700">{p.prep}</div>
          <ul className="space-y-2 text-sm">
            {p.uses.map((u) => (
              <li key={`${u.case}-${u.meaning}`} className="flex gap-3">
                <span className="w-28 shrink-0">
                  <CaseLink c={u.case} onOpen={onOpenCase} />
                </span>
                <span className="min-w-0">
                  <span className="text-slate-700">{u.meaning}</span>
                  <span className="block italic text-slate-500">{u.example}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function FixedPreps({ items, onOpenCase }: { items: typeof guide.fixedPrepositions; onOpenCase: (c: Case) => void }) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <div className="font-medium">{t({ ru: 'Предлоги с одним падежом', pl: 'Przyimki z jednym przypadkiem' })}</div>
      {items.map((f) => (
        <div key={f.case} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="w-28 shrink-0">
            <CaseLink c={f.case} onOpen={onOpenCase} />
          </span>
          <span className="text-slate-700">{f.preps.join(', ')}</span>
        </div>
      ))}
    </div>
  );
}

function PrepsView({ onOpenCase }: { onOpenCase: (c: Case) => void }) {
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-600">
        {t({
          ru: 'У этих предлогов несколько падежей — выбирает значение. Главный вопрос: где? → Miejscownik / Narzędnik, куда? → Biernik.',
          pl: 'Te przyimki łączą się z kilkoma przypadkami — decyduje znaczenie. Najważniejsze pytanie: gdzie? → Miejscownik / Narzędnik, dokąd? → Biernik.',
        })}
      </p>
      <PrepCards preps={guide.prepositions} onOpenCase={onOpenCase} />
      <FixedPreps items={guide.fixedPrepositions} onOpenCase={onOpenCase} />
    </section>
  );
}

function ItemCard({ it, highlighted = false }: { it: GuideItem; highlighted?: boolean }) {
  const navigate = useNavigate();
  const tasks = it.rule ? (countByRule().get(it.rule) ?? 0) : 0;
  return (
    <div
      id={situationAnchor(it.id)}
      className={`scroll-mt-4 space-y-2 rounded-xl border bg-white p-4 ${
        highlighted ? 'border-beak-500 ring-2 ring-beak-300' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold">{it.signal}</h4>
        {it.trap && (
          <span
            className="shrink-0 rounded-full bg-beak-300 px-2 py-0.5 text-xs font-medium text-slate-800"
            title={t({ ru: 'Здесь польский расходится с русским', pl: 'Tu polski różni się od rosyjskiego' })}
          >
            {t({ ru: '≠ по-русски', pl: '≠ po rosyjsku' })}
          </span>
        )}
      </div>
      <p className="text-sm text-slate-700">{it.explanation}</p>
      <ul className="space-y-1 border-l-2 border-brand-200 pl-3 text-sm">
        {it.examples.map((e) => (
          <li key={e.pl}>
            <span className="font-medium">{e.pl}</span> <span className="text-slate-500">— {e.ru}</span>
          </li>
        ))}
      </ul>
      {it.rule && tasks > 0 && (
        <button
          onClick={() => navigate('/train/cases', { state: { preset: { rules: [it.rule] } } })}
          className="text-sm text-brand-700 hover:underline"
        >
          {t({ ru: 'Тренировать это правило →', pl: 'Ćwicz tę regułę →' })}
        </button>
      )}
    </div>
  );
}

function SearchResults({ query, onOpenCase }: { query: string; onOpenCase: (c: Case) => void }) {
  const preps = useMemo(
    () =>
      guide.prepositions
        .map((p) => ({ ...p, uses: p.uses.filter((u) => useText(p.prep, u).includes(query)) }))
        .filter((p) => p.uses.length > 0),
    [query],
  );
  const fixed = useMemo(
    () =>
      guide.fixedPrepositions
        .map((f) => ({ ...f, preps: f.preps.filter((p) => norm(p).includes(query)) }))
        .filter((f) => f.preps.length > 0),
    [query],
  );
  const sections = useMemo(
    () =>
      guide.cases
        .map((gc) => ({ c: gc.case, items: gc.items.filter((it) => itemText(it).includes(query)) }))
        .filter((s) => s.items.length > 0),
    [query],
  );

  if (preps.length === 0 && fixed.length === 0 && sections.length === 0)
    return (
      <p className="text-sm text-slate-500">
        {t({ ru: 'Ничего не нашлось. Попробуй предлог, глагол или русское слово.', pl: 'Nic nie znaleziono. Spróbuj przyimka, czasownika albo słowa.' })}
      </p>
    );

  return (
    <div className="space-y-6">
      {(preps.length > 0 || fixed.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t({ ru: 'Предлоги', pl: 'Przyimki' })}</h2>
          {preps.length > 0 && <PrepCards preps={preps} onOpenCase={onOpenCase} />}
          {fixed.length > 0 && <FixedPreps items={fixed} onOpenCase={onOpenCase} />}
        </section>
      )}
      {sections.map(({ c, items }) => (
        <section key={c} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {CASE_LABELS[c].pl} <span className="text-base font-normal text-slate-500">· {CASE_LABELS[c].ru}</span>
            </h2>
            <button onClick={() => onOpenCase(c)} className="text-sm text-brand-700 hover:underline">
              {t({ ru: 'страница падежа →', pl: 'strona przypadku →' })}
            </button>
          </div>
          <CaseSituations c={c} items={items} />
        </section>
      ))}
    </div>
  );
}
