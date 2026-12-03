import { diffChars } from './diff';
import { t } from '../core/i18n';

/**
 * Две строки с подсветкой различий: «Ты написал» — лишнее зачёркнуто красным,
 * «Правильно» — недостающее подчёркнуто зелёным.
 */
export function DiffText({ given, expected }: { given: string; expected: string }) {
  const parts = diffChars(given, expected);
  return (
    <div className="space-y-1 font-mono text-lg">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="w-24 shrink-0 font-sans text-xs text-slate-500">{t({ ru: 'Ты написал', pl: 'Twoja odpowiedź' })}</span>
        <span className="whitespace-pre-wrap">
          {parts.map((p, i) =>
            p.op === 'ins' ? null : p.op === 'del' ? (
              <span key={i} className="rounded-sm bg-rose-100 text-rose-700 line-through">
                {p.text}
              </span>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="w-24 shrink-0 font-sans text-xs text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}</span>
        <span className="whitespace-pre-wrap">
          {parts.map((p, i) =>
            p.op === 'del' ? null : p.op === 'ins' ? (
              <span key={i} className="rounded-sm bg-emerald-100 font-semibold text-emerald-800 underline">
                {p.text}
              </span>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </span>
      </div>
    </div>
  );
}
