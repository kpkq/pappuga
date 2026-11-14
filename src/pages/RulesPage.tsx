import { rules, sentences } from '../modules/cases/data';
import { CASE_LABELS } from '../modules/cases/labels';
import { CASES } from '../modules/cases/types';

export default function RulesPage() {
  const countByRule = new Map<string, number>();
  for (const s of sentences)
    for (const sl of s.slots) countByRule.set(sl.rule, (countByRule.get(sl.rule) ?? 0) + 1);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Справочник правил</h1>
      {CASES.map((c) => {
        const list = rules.filter((r) => r.cases[0] === c);
        if (list.length === 0) return null;
        return (
          <section key={c} className="space-y-3">
            <h2 className="text-lg font-semibold">
              {CASE_LABELS[c].pl}{' '}
              <span className="font-normal text-slate-500">
                · {CASE_LABELS[c].ru} · {CASE_LABELS[c].question}
              </span>
            </h2>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
              {list.map((r) => (
                <details key={r.id} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50">
                    <h3 className="font-medium">{r.title}</h3>
                    <span className="flex shrink-0 items-center gap-3 text-xs text-slate-400">
                      {countByRule.get(r.id) ?? 0} заданий
                      <span className="text-base transition group-open:rotate-180">▾</span>
                    </span>
                  </summary>
                  <div className="px-4 pb-4">
                    <p className="text-sm text-slate-600">{r.explanation}</p>
                    <ul className="mt-2 text-sm italic text-slate-500">
                      {r.examples.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                </details>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
