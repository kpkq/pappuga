import { CASE_LABELS } from '../labels';
import { CASES, lexemeForms, type Case, type GNumber, type Lexeme, type Pronoun } from '../types';
import type { PronounContext } from '../exercises';

const cellCls = (active: boolean) =>
  `px-3 py-1 ${active ? 'bg-amber-200 font-semibold' : ''}`;

/** Таблица склонения существительного с подсвеченной клеткой. */
export function LexemeTable({ lexeme, active }: { lexeme: Lexeme; active?: { case: Case; number: GNumber } }) {
  return (
    <table className="text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="px-3 py-1 font-normal" />
          <th className="px-3 py-1 font-normal">ед. ч.</th>
          <th className="px-3 py-1 font-normal">{lexeme.forms.pl ? 'мн. ч.' : 'мн. ч. нет'}</th>
        </tr>
      </thead>
      <tbody>
        {CASES.map((c) => (
          <tr key={c} className="border-t border-slate-100">
            <th className="px-3 py-1 text-left font-medium text-slate-600">{CASE_LABELS[c].pl}</th>
            {(['sg', 'pl'] as const).map((n) => (
              <td key={n} className={`${cellCls(active?.case === c && active.number === n)} ${n === 'pl' && !lexeme.forms.pl ? 'text-slate-400' : ''}`}>
                {lexemeForms(lexeme, n, c).join(' / ') || '—'}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Таблица склонения местоимения: без предлога (полная / краткая) и после предлога. */
export function PronounTable({
  pronoun,
  active,
}: {
  pronoun: Pronoun;
  active?: { case: Case; context: PronounContext };
}) {
  return (
    <table className="text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="px-3 py-1 font-normal" />
          <th className="px-3 py-1 font-normal">без предлога</th>
          <th className="px-3 py-1 font-normal">после предлога</th>
        </tr>
      </thead>
      <tbody>
        {CASES.filter((c) => c !== 'W').map((c) => {
          const cell = pronoun.forms[c];
          const plain = [...(cell?.plain ?? []), ...(cell?.short ?? []).map((s) => `${s} (кратк.)`)];
          return (
            <tr key={c} className="border-t border-slate-100">
              <th className="px-3 py-1 text-left font-medium text-slate-600">{CASE_LABELS[c].pl}</th>
              <td className={cellCls(active?.case === c && active.context === 'plain')}>
                {plain.join(', ') || '—'}
              </td>
              <td className={cellCls(active?.case === c && active.context === 'prep')}>
                {c === 'M' ? '—' : (cell?.prep ?? []).join(', ') || '—'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
