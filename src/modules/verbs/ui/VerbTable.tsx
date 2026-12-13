import { t } from '../../../core/i18n';
import { cellForms, type AnyCell, type Kind } from '../exercises';
import type { Verb } from '../types';

type P = { verb: Verb; right?: AnyCell; wrong?: string };

/** Клетка таблицы: верная подсвечена зелёным, выбранная по ошибке — красным. */
function Cell({ verb, cell, right, wrong }: P & { cell: AnyCell }) {
  const forms = cellForms(verb, cell);
  const cls = cell === right ? 'bg-emerald-100 font-semibold text-emerald-900' : cell === wrong ? 'bg-rose-100 text-rose-900' : '';
  return (
    <td className={`px-3 py-1.5 ${cls}`} lang="pl">
      {forms.length ? forms.join(' / ') : <span className="text-slate-300">—</span>}
    </td>
  );
}

const th = 'px-3 py-1.5 text-left font-normal text-slate-500';
const captionCls = 'pb-1 text-left text-xs text-slate-400';

/** Список «кто — форма» (повелительное, вежливое, запрет). */
function ListTable({ caption, head, rows, p }: { caption: string; head?: string[]; rows: [string, ...AnyCell[]][]; p: P }) {
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <caption className={captionCls}>{caption}</caption>
        {head && (
          <thead>
            <tr className="border-b border-slate-200">
              <th className={th} />
              {head.map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="divide-y divide-slate-100">
          {rows.map(([who, ...cells]) => (
            <tr key={cells[0]}>
              <th className={th} lang="pl">
                {who}
              </th>
              {cells.map((c) => (
                <Cell key={c} {...p} cell={c} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Таблица вида задания для глагола (формы — из Викисловаря). */
export function VerbTable({ verb, kind, right, wrong }: { verb: Verb; kind: Kind; right?: AnyCell; wrong?: string }) {
  const p = { verb, right, wrong };
  if (kind === 'imp')
    return (
      <ListTable
        caption="tryb rozkazujący"
        rows={[
          ['ty', 'imp:2sg'],
          ['on / ona', 'imp:3sg'],
          ['my', 'imp:1pl'],
          ['wy', 'imp:2pl'],
          ['oni / one', 'imp:3pl'],
        ]}
        p={p}
      />
    );
  if (kind === 'pol')
    return (
      <ListTable
        caption={t({
          ru: 'вежливо: niech pan… или proszę + инфинитив',
          pl: 'grzecznie: niech pan… albo proszę + bezokolicznik',
        })}
        rows={[
          ['pan', 'pol:pan'],
          ['pani', 'pol:pani'],
          ['państwo', 'pol:państwo'],
        ]}
        p={p}
      />
    );
  if (kind === 'neg')
    return (
      <ListTable
        caption={`nie + tryb rozkazujący`}
        head={[
          `${t({ ru: 'запрет', pl: 'zakaz' })} · ${verb.pair ?? ''}`,
          `${t({ ru: 'предостережение', pl: 'przestroga' })} · ${verb.lemma}`,
        ]}
        rows={[
          ['ty', 'neg:2sg', 'negpf:2sg'],
          ['wy', 'neg:2pl', 'negpf:2pl'],
        ]}
        p={p}
      />
    );

  const k = kind === 'gdyby' ? 'gdyby' : 'cond';
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <caption className={captionCls}>{kind === 'gdyby' ? 'gdy + -bym, -byś… + czas przeszły' : 'tryb przypuszczający'}</caption>
        <thead>
          <tr className="border-b border-slate-200">
            <th className={th} />
            <th className={th}>{t({ ru: 'ед. м.', pl: 'lp. m.' })}</th>
            <th className={th}>{t({ ru: 'ед. ж.', pl: 'lp. ż.' })}</th>
            <th className={th}>{t({ ru: 'ед. ср.', pl: 'lp. n.' })}</th>
            <th className={th}>{t({ ru: 'мн. м.-личн.', pl: 'lm. mos.' })}</th>
            <th className={th}>{t({ ru: 'мн. прочие', pl: 'lm. nmos.' })}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(['1', '2', '3'] as const).map((n) => (
            <tr key={n}>
              <th className={th} lang="pl">
                {n === '1' ? 'ja / my' : n === '2' ? 'ty / wy' : 'on… / oni…'}
              </th>
              <Cell {...p} cell={`${k}:${n}sg:m`} />
              <Cell {...p} cell={`${k}:${n}sg:f`} />
              {n === '3' ? <Cell {...p} cell={`${k}:3sg:n`} /> : <td className="px-3 py-1.5 text-slate-300">—</td>}
              <Cell {...p} cell={`${k}:${n}pl:m-pers`} />
              <Cell {...p} cell={`${k}:${n}pl:other`} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
