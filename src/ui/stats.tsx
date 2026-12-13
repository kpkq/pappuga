import type { ReactNode } from 'react';
import type { Bucket } from '../core/stats/aggregate';
import { t } from '../core/i18n';

export const pct = (x: number) => `${Math.round(x * 100)}%`;

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-sm text-slate-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export interface BarRow {
  key: string;
  label: string;
  bucket?: Bucket; // нет — ещё не было ответов
}

/** Горизонтальные полосы точности, один цвет; подпись — текстом, не цветом. */
export function AccuracyBars({ rows }: { rows: BarRow[] }) {
  return (
    <div className="space-y-1.5">
      {rows.map((r) => {
        const b = r.bucket;
        const tip = b ? `${r.label}: ${pct(b.accuracy)} (${b.correct} ${t({ ru: 'из', pl: 'z' })} ${b.total})`
          : `${r.label}: ${t({ ru: 'нет ответов', pl: 'brak odpowiedzi' })}`;
        return (
          <div key={r.key} title={tip} className="group grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-sm">
            <span className="truncate text-slate-700">{r.label}</span>
            <div className="h-3 rounded-full bg-slate-100">
              {b && (
                <div
                  className="h-full rounded-full bg-brand-600 transition-colors group-hover:bg-brand-800"
                  style={{ width: `${Math.max(b.accuracy * 100, 2)}%` }}
                />
              )}
            </div>
            <span className="text-right tabular-nums text-slate-600">
              {b ? (
                <>
                  {pct(b.accuracy)} <span className="text-slate-400">· {b.total}</span>
                </>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
