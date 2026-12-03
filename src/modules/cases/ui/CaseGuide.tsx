import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { guide, sentences } from '../data';
import { CASE_LABELS, caseHint } from '../labels';
import { CASES, type Case, type GuideItem, type GuidePrepUse } from '../types';
import { t } from '../../../core/i18n';

// Гайд «Как выбрать падеж» (SPEC §10, этап 9a): алгоритм, предлоги с несколькими падежами, ситуации по падежам.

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

const sectionId = (c: Case) => `guide-${c}`;
const scrollToCase = (c: Case) => document.getElementById(sectionId(c))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

let ruleCounts: Map<string, number> | undefined;
const countByRule = () => {
  if (!ruleCounts) {
    ruleCounts = new Map();
    for (const s of sentences) for (const sl of s.slots) ruleCounts.set(sl.rule, (ruleCounts.get(sl.rule) ?? 0) + 1);
  }
  return ruleCounts;
};

function CaseChip({ c, onClick }: { c: Case; onClick?: () => void }) {
  return (
    <button
      onClick={onClick ?? (() => scrollToCase(c))}
      className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
      title={caseHint(c)}
    >
      {CASE_LABELS[c].pl}
    </button>
  );
}

function TrapBadge() {
  return (
    <span
      className="shrink-0 rounded-full bg-beak-300 px-2 py-0.5 text-xs font-medium text-slate-800"
      title={t({ ru: 'Здесь польский расходится с русским', pl: 'Tu polski różni się od rosyjskiego' })}
    >
      {t({ ru: '≠ по-русски', pl: '≠ po rosyjsku' })}
    </span>
  );
}

export function CaseGuide({ focus, onOpenCase }: { focus?: Case; onOpenCase: (c: Case) => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const query = norm(q.trim());

  useEffect(() => {
    if (focus) document.getElementById(sectionId(focus))?.scrollIntoView({ block: 'start' });
  }, [focus]);

  const preps = useMemo(
    () =>
      guide.prepositions
        .map((p) => ({ ...p, uses: query ? p.uses.filter((u) => useText(p.prep, u).includes(query)) : p.uses }))
        .filter((p) => p.uses.length > 0),
    [query],
  );
  const fixed = useMemo(
    () =>
      guide.fixedPrepositions
        .map((f) => ({ ...f, preps: query ? f.preps.filter((p) => norm(p).includes(query)) : f.preps }))
        .filter((f) => f.preps.length > 0),
    [query],
  );
  const sections = useMemo(
    () =>
      guide.cases
        .map((gc) => ({ ...gc, items: query ? gc.items.filter((it) => itemText(it).includes(query)) : gc.items }))
        .filter((gc) => gc.items.length > 0),
    [query],
  );
  const found = sections.reduce((n, s) => n + s.items.length, 0) + preps.reduce((n, p) => n + p.uses.length, 0);

  const train = (rule: string) => navigate('/train/cases', { state: { preset: { rules: [rule] } } });

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <p className="text-sm text-slate-600">
          {t({
            ru: 'Как понять, какой падеж нужен: алгоритм по шагам, предлоги с несколькими падежами и ситуации-сигналы для каждого падежа. Пометка «≠ по-русски» — там, где польский расходится с русским.',
            pl: 'Jak rozpoznać, jakiego przypadku potrzeba: algorytm krok po kroku, przyimki z kilkoma przypadkami i sygnały dla każdego przypadku. Znak «≠ po rosyjsku» — tam, gdzie polski różni się od rosyjskiego.',
          })}
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t({ ru: 'Найти: o, czekać, через, разница…', pl: 'Szukaj: o, czekać, przez, różnica…' })}
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2"
          aria-label={t({ ru: 'Поиск по гайду', pl: 'Wyszukiwanie w przewodniku' })}
        />
        {!query && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
            {t({ ru: 'К падежу:', pl: 'Do przypadku:' })}
            {CASES.map((c) => (
              <CaseChip key={c} c={c} />
            ))}
          </div>
        )}
        {query && found === 0 && (
          <p className="text-sm text-slate-500">
            {t({ ru: 'Ничего не нашлось. Попробуй предлог, глагол или русское слово.', pl: 'Nic nie znaleziono. Spróbuj przyimka, czasownika albo słowa.' })}
          </p>
        )}
      </header>

      {!query && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t({ ru: 'Пошагово', pl: 'Krok po kroku' })}</h2>
          <p className="text-sm text-slate-600">
            {t({ ru: 'Задавай вопросы по порядку — первый подходящий ответ и даёт падеж.', pl: 'Zadawaj pytania po kolei — pierwsza pasująca odpowiedź daje przypadek.' })}
          </p>
          <ol className="space-y-2">
            {guide.steps.map((st, i) => (
              <li key={st.question} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="font-medium">{st.question}</div>
                  <p className="text-sm text-slate-600">{st.answer}</p>
                  <div className="flex flex-wrap gap-1">
                    {st.cases.map((c) => (
                      <CaseChip key={c} c={c} />
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(preps.length > 0 || fixed.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t({ ru: 'Предлоги', pl: 'Przyimki' })}</h2>
          {!query && (
            <p className="text-sm text-slate-600">
              {t({
                ru: 'У этих предлогов несколько падежей — выбирает значение. Главный вопрос: где? → Miejscownik / Narzędnik, куда? → Biernik.',
                pl: 'Te przyimki łączą się z kilkoma przypadkami — decyduje znaczenie. Najważniejsze pytanie: gdzie? → Miejscownik / Narzędnik, dokąd? → Biernik.',
              })}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {preps.map((p) => (
              <div key={p.prep} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2 text-lg font-bold text-brand-700">{p.prep}</div>
                <ul className="space-y-2 text-sm">
                  {p.uses.map((u) => (
                    <li key={`${u.case}-${u.meaning}`} className="flex gap-2">
                      <span className="w-24 shrink-0">
                        <CaseChip c={u.case} />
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
          {fixed.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <div className="font-medium">{t({ ru: 'Предлоги с одним падежом', pl: 'Przyimki z jednym przypadkiem' })}</div>
              {fixed.map((f) => (
                <div key={f.case} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <CaseChip c={f.case} />
                  <span className="text-slate-700">{f.preps.join(', ')}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {sections.map((gc) => (
        <section key={gc.case} id={sectionId(gc.case)} className="scroll-mt-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">
              {CASE_LABELS[gc.case].pl}{' '}
              <span className="text-base font-normal text-slate-500">
                · {CASE_LABELS[gc.case].ru} · <i>{CASE_LABELS[gc.case].question}</i>
              </span>
            </h2>
            <button onClick={() => onOpenCase(gc.case)} className="text-sm text-brand-700 hover:underline">
              {t({ ru: 'окончания →', pl: 'końcówki →' })}
            </button>
          </div>
          {!query && <p className="text-sm text-slate-600">{gc.summary}</p>}
          <div className="space-y-3">
            {gc.items.map((it) => {
              const tasks = it.rule ? (countByRule().get(it.rule) ?? 0) : 0;
              return (
                <div key={it.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{it.signal}</h3>
                    {it.trap && <TrapBadge />}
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
                    <button onClick={() => train(it.rule!)} className="text-sm text-brand-700 hover:underline">
                      {t({ ru: 'Тренировать это правило →', pl: 'Ćwicz tę regułę →' })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </article>
  );
}
