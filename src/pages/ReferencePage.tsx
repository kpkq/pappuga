import { useNavigate, useSearchParams } from 'react-router-dom';
import { pronouns, reference, rules, sentences } from '../modules/cases/data';
import { CASE_LABELS } from '../modules/cases/labels';
import { AdjectiveCaseLine, AdjectivesReference } from '../modules/cases/ui/AdjectivesReference';
import { CaseGuide } from '../modules/cases/ui/CaseGuide';
import { CASES, GENDERS, type Case, type Gender, type RefEnding } from '../modules/cases/types';
import { localized, t } from '../core/i18n';

type Tab = 'summary' | 'guide' | Case | 'pron' | 'adj';
const TABS: { id: Tab; label: string }[] = [
  { id: 'summary', get label() { return t({ ru: 'Сводка', pl: 'Przegląd' }); } },
  { id: 'guide', get label() { return t({ ru: 'Как выбрать', pl: 'Jak wybrać' }); } },
  ...CASES.map((c) => ({ id: c as Tab, label: CASE_LABELS[c].pl })),
  { id: 'pron', get label() { return t({ ru: 'Местоимения', pl: 'Zaimki' }); } },
  { id: 'adj', get label() { return t({ ru: 'Прилагательные', pl: 'Przymiotniki' }); } },
];

const MASC = { ru: 'м. р.', pl: 'r. m.' };
const GENDER_SHORT: Record<Gender, { title: string; hint: string }> = {
  'm-pers': localized({ title: MASC, hint: { ru: 'люди', pl: 'osoby' } }),
  'm-anim': localized({ title: MASC, hint: { ru: 'животные', pl: 'zwierzęta' } }),
  'm-inan': localized({ title: MASC, hint: { ru: 'предметы', pl: 'rzeczy' } }),
  f: localized({ title: { ru: 'ж. р.', pl: 'r. ż.' }, hint: { ru: '', pl: '' } }),
  n: localized({ title: { ru: 'ср. р.', pl: 'r. n.' }, hint: { ru: '', pl: '' } }),
};

export default function ReferencePage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = TABS.some((t) => t.id === raw) ? (raw as Tab) : 'summary';
  const focusRaw = params.get('case');
  const focus = CASES.find((c) => c === focusRaw);
  const open = (t: Tab, guideCase?: Case) => {
    setParams(t === 'summary' ? {} : guideCase ? { tab: t, case: guideCase } : { tab: t });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Справочник', pl: 'Kompendium' })}</h1>
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t({ ru: 'Разделы справочника', pl: 'Działy kompendium' })}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => open(t.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition ${
              tab === t.id
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'summary' && <SummaryTab onOpen={open} />}
      {tab === 'guide' && <CaseGuide focus={focus} onOpenCase={(c) => open(c)} />}
      {tab === 'pron' && <PronounsTab />}
      {tab === 'adj' && <AdjectivesReference />}
      {tab !== 'summary' && tab !== 'guide' && tab !== 'pron' && tab !== 'adj' && (
        <CaseTab c={tab} onGuide={() => open('guide', tab)} />
      )}
    </div>
  );
}

function SummaryTab({ onOpen }: { onOpen: (t: Tab) => void }) {
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-600">
        {t({
          ru: 'Главные окончания на одном экране. Нажми на падеж, чтобы открыть подробности: предлоги, все варианты окончаний, исключения и примеры.',
          pl: 'Najważniejsze końcówki na jednym ekranie. Kliknij przypadek, aby zobaczyć szczegóły: przyimki, wszystkie warianty końcówek, wyjątki i przykłady.',
        })}{' '}
        <button onClick={() => onOpen('guide')} className="text-brand-700 hover:underline">
          {t({ ru: 'Не знаешь, какой падеж нужен? Как выбрать →', pl: 'Nie wiesz, jakiego przypadku użyć? Jak wybrać →' })}
        </button>
      </p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">{t({ ru: 'Падеж', pl: 'Przypadek' })}</th>
              <th className="px-3 py-2 font-medium">{t({ ru: 'м. р. ед.', pl: 'r. m. l. poj.' })}</th>
              <th className="px-3 py-2 font-medium">{t({ ru: 'ж. р. ед.', pl: 'r. ż. l. poj.' })}</th>
              <th className="px-3 py-2 font-medium">{t({ ru: 'ср. р. ед.', pl: 'r. n. l. poj.' })}</th>
              <th className="px-3 py-2 font-medium">{t({ ru: 'мн. ч.', pl: 'l. mn.' })}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {CASES.map((c) => {
              const s = reference.summary[c];
              return (
                <tr key={c} className="align-top">
                  <th className="px-3 py-2 text-left">
                    <button onClick={() => onOpen(c)} className="font-semibold text-brand-700 hover:underline">
                      {CASE_LABELS[c].pl}
                    </button>
                    <div className="text-xs font-normal text-slate-500">{CASE_LABELS[c].question}</div>
                  </th>
                  <td className="px-3 py-2 font-mono text-[13px]">{s.m}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{s.f}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{s.n}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{s.pl}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((p) => (
        <span key={p} className="rounded-md bg-slate-100 px-2 py-0.5 text-sm text-slate-700">
          {p}
        </span>
      ))}
    </div>
  );
}

function EndingList({ items }: { items: RefEnding[] }) {
  return (
    <ul className="space-y-1">
      {items.map((it) => (
        <li key={it.e}>
          <b className="font-mono text-brand-700">{it.e}</b> <span className="text-slate-700">{it.ex.join(', ')}</span>
          {it.note && <div className="text-xs text-slate-500">{it.note}</div>}
        </li>
      ))}
    </ul>
  );
}

function CaseTab({ c, onGuide }: { c: Case; onGuide: () => void }) {
  const navigate = useNavigate();
  const rc = reference.cases[c];
  const caseRules = rules.filter((r) => r.cases.includes(c) && !r.id.startsWith('pron_'));
  const countByRule = new Map<string, number>();
  for (const s of sentences) for (const sl of s.slots) countByRule.set(sl.rule, (countByRule.get(sl.rule) ?? 0) + 1);

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-2xl font-bold">
            {CASE_LABELS[c].pl}{' '}
            <span className="text-base font-normal text-slate-500">
              · {rc.ru} · <i>{rc.questions}</i>
            </span>
          </h2>
          <button
            onClick={() => navigate('/train/cases', { state: { preset: { cases: [c] } } })}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Тренировать', pl: 'Ćwicz' })} {CASE_LABELS[c].pl}
          </button>
        </div>
        <p className="text-slate-700">
          {rc.usage}{' '}
          <button onClick={onGuide} className="text-brand-700 hover:underline">
            {t({ ru: `Когда ставить ${CASE_LABELS[c].pl} →`, pl: `Kiedy użyć: ${CASE_LABELS[c].pl} →` })}
          </button>
        </p>
      </header>

      {(rc.prepositions.length > 0 || rc.verbs.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {rc.prepositions.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-medium text-slate-500">{t({ ru: 'Предлоги', pl: 'Przyimki' })}</h3>
              <Chips items={rc.prepositions} />
            </section>
          )}
          {rc.verbs.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-medium text-slate-500">{t({ ru: 'Глаголы и конструкции', pl: 'Czasowniki i konstrukcje' })}</h3>
              <Chips items={rc.verbs} />
            </section>
          )}
        </div>
      )}

      <section className="space-y-2">
        <h3 className="font-semibold">{t({ ru: 'Окончания', pl: 'Końcówki' })}</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="w-16 px-2 py-2 font-medium sm:w-28 sm:px-3">{t({ ru: 'Род', pl: 'Rodzaj' })}</th>
                <th className="px-3 py-2 font-medium">{t({ ru: 'ед. ч.', pl: 'l. poj.' })}</th>
                <th className="px-3 py-2 font-medium">{t({ ru: 'мн. ч.', pl: 'l. mn.' })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {GENDERS.map((g) => (
                <tr key={g} className="align-top">
                  <th className="px-2 py-2 text-left font-medium sm:px-3">
                    {GENDER_SHORT[g].title}
                    {GENDER_SHORT[g].hint && (
                      <div className="text-xs font-normal text-slate-500">{GENDER_SHORT[g].hint}</div>
                    )}
                  </th>
                  <td className="px-2 py-2 sm:px-3">
                    <EndingList items={rc.endings[g].sg} />
                  </td>
                  <td className="px-2 py-2 sm:px-3">
                    <EndingList items={rc.endings[g].pl} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdjectiveCaseLine c={c} />
      </section>

      <section className="space-y-2 rounded-xl border border-beak-300 bg-beak-300/20 p-4">
        <h3 className="font-semibold">{t({ ru: 'Запомни', pl: 'Zapamiętaj' })}</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {rc.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">{t({ ru: 'Примеры', pl: 'Przykłady' })}</h3>
        <ul className="space-y-1.5">
          {rc.examples.map((e) => (
            <li key={e.pl} className="text-sm">
              <span className="font-medium">{e.pl}</span> <span className="text-slate-500">— {e.ru}</span>
            </li>
          ))}
        </ul>
      </section>

      {caseRules.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">{t({ ru: 'Правила в тренажёре', pl: 'Reguły w trenerze' })}</h3>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {caseRules.map((r) => (
              <details key={r.id} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50">
                  <span className="font-medium">{r.title}</span>
                  <span className="flex shrink-0 items-center gap-3 text-xs text-slate-400">
                    {countByRule.get(r.id) ?? 0} {t({ ru: 'заданий', pl: 'zadań' })}
                    <span className="text-base transition group-open:rotate-180">▾</span>
                  </span>
                </summary>
                <div className="space-y-2 px-4 pb-4 text-sm">
                  <p className="text-slate-600">{r.explanation}</p>
                  <p className="italic text-slate-500">{r.examples.join(' · ')}</p>
                  {(countByRule.get(r.id) ?? 0) > 0 && (
                    <button
                      onClick={() => navigate('/train/cases', { state: { preset: { rules: [r.id] } } })}
                      className="text-brand-700 hover:underline"
                    >
                      {t({ ru: 'Тренировать это правило →', pl: 'Ćwicz tę regułę →' })}
                    </button>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

function PronounsTab() {
  const navigate = useNavigate();
  const pronRules = rules.filter((r) => r.id.startsWith('pron_'));
  const cases = CASES.filter((c) => c !== 'W');
  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-2xl font-bold">{t({ ru: 'Местоимения', pl: 'Zaimki' })}</h2>
        <button
          onClick={() => navigate('/train/cases', { state: { preset: { modes: ['pronouns'] } } })}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          {t({ ru: 'Тренировать местоимения', pl: 'Ćwicz zaimki' })}
        </button>
      </div>
      <p className="text-sm text-slate-600">
        {t({ ru: 'В клетке: полная форма,', pl: 'W komórce: forma pełna,' })}{' '}
        <span className="text-slate-500">{t({ ru: 'краткая (кратк.)', pl: 'krótka (krót.)' })}</span>{' '}
        {t({ ru: 'и', pl: 'i' })} <b className="text-brand-700">{t({ ru: 'после предлога', pl: 'po przyimku' })}</b>.
      </p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium" />
              {pronouns.map((p) => (
                <th key={p.lemma} className="px-3 py-2 font-medium">
                  <span className="text-slate-900">{p.lemma}</span>
                  <div className="text-xs font-normal">{p.translation}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cases.map((c) => (
              <tr key={c} className="align-top">
                <th className="px-3 py-2 text-left font-medium">{CASE_LABELS[c].pl}</th>
                {pronouns.map((p) => {
                  const cell = p.forms[c];
                  const plain = cell?.plain ?? [];
                  const short = cell?.short ?? [];
                  const prep = (cell?.prep ?? []).filter((f) => c === 'Ms' || !plain.includes(f));
                  const empty = plain.length === 0 && short.length === 0 && (c === 'M' || prep.length === 0);
                  return (
                    <td key={p.lemma} className="px-3 py-2">
                      {empty && <div className="text-slate-300">—</div>}
                      {plain.length > 0 && <div>{plain.join(', ')}</div>}
                      {short.length > 0 && <div className="text-slate-500">{short.join(', ')} ({t({ ru: 'кратк.', pl: 'krót.' })})</div>}
                      {c !== 'M' && prep.length > 0 && <div className="font-semibold text-brand-700">{prep.join(', ')}</div>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-2 rounded-xl border border-beak-300 bg-beak-300/20 p-4">
        <h3 className="font-semibold">{t({ ru: 'Запомни', pl: 'Zapamiętaj' })}</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {reference.pronounNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      {pronRules.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">{t({ ru: 'Правила в тренажёре', pl: 'Reguły w trenerze' })}</h3>
          {pronRules.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <div className="font-medium">{r.title}</div>
              <p className="mt-1 text-slate-600">{r.explanation}</p>
              <p className="mt-1 italic text-slate-500">{r.examples.join(' · ')}</p>
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
