import { ADJ_COLUMN_LABELS, CASE_LABELS } from '../labels';
import {
  ADJ_COLUMNS,
  adjColumnForms,
  CASES,
  lexemeForms,
  type AdjColumn,
  type Adjective,
  type Case,
  type GNumber,
  type Lexeme,
  type Pronoun,
} from '../types';
import type { PronounContext } from '../exercises';
import { t } from '../../../core/i18n';

const cellCls = (active: boolean) =>
  `px-3 py-1 ${active ? 'bg-amber-200 font-semibold' : ''}`;

/** Таблица склонения существительного с подсвеченной клеткой. */
export function LexemeTable({ lexeme, active }: { lexeme: Lexeme; active?: { case: Case; number: GNumber } }) {
  return (
    <table className="text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="px-3 py-1 font-normal" />
          <th className="px-3 py-1 font-normal">{t({ ru: 'ед. ч.', pl: 'l. poj.' })}</th>
          <th className="px-3 py-1 font-normal">{lexeme.forms.pl ? t({ ru: 'мн. ч.', pl: 'l. mn.' }) : t({ ru: 'мн. ч. нет', pl: 'brak l. mn.' })}</th>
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
          <th className="px-3 py-1 font-normal">{t({ ru: 'без предлога', pl: 'bez przyimka' })}</th>
          <th className="px-3 py-1 font-normal">{t({ ru: 'после предлога', pl: 'po przyimku' })}</th>
        </tr>
      </thead>
      <tbody>
        {CASES.filter((c) => c !== 'W').map((c) => {
          const cell = pronoun.forms[c];
          const plain = [...(cell?.plain ?? []), ...(cell?.short ?? []).map((s) => `${s} (${t({ ru: 'кратк.', pl: 'krót.' })})`)];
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

/** Таблица склонения прилагательного (как в Викисловаре): ед. ч. — 4 столбца, мн. ч. — 2. */
export function AdjectiveTable({
  adjective,
  active,
  showVocative = false,
}: {
  adjective: Adjective;
  active?: { case: Case; column: AdjColumn };
  showVocative?: boolean;
}) {
  const sg = ADJ_COLUMNS.filter((c) => c.startsWith('sg'));
  return (
    <table className="text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="px-3 py-1 font-normal" />
          <th className="px-3 py-1 text-center font-normal" colSpan={sg.length}>
            {t({ ru: 'ед. ч.', pl: 'l. poj.' })}
          </th>
          <th className="px-3 py-1 text-center font-normal" colSpan={ADJ_COLUMNS.length - sg.length}>
            {t({ ru: 'мн. ч.', pl: 'l. mn.' })}
          </th>
        </tr>
        <tr>
          <th className="px-3 py-1 font-normal" />
          {ADJ_COLUMNS.map((col) => (
            <th key={col} className="px-3 py-1 font-normal" title={ADJ_COLUMN_LABELS[col].full}>
              {ADJ_COLUMN_LABELS[col].short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {CASES.filter((c) => showVocative || c !== 'W').map((c) => (
          <tr key={c} className="border-t border-slate-100">
            <th className="px-3 py-1 text-left font-medium text-slate-600">{CASE_LABELS[c].pl}</th>
            {ADJ_COLUMNS.map((col) => (
              <td key={col} className={cellCls(active?.case === c && active.column === col)}>
                {adjColumnForms(adjective, col, c).join(' / ')}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
