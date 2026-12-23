import { Fragment, useMemo } from 'react';
import { flatAttempts, type Attempt } from '../../../core/types';
import { getLang, t, tp } from '../../../core/i18n';
import { AccuracyBars, Card, pct } from '../../../ui/stats';
import { CONFUSIONS, type Confusion } from '../confusions';
import {
  accuracy,
  confusionReport,
  confusionStats,
  confusionTasks,
  MIN_ANSWERS,
  type ConfusionReport,
  type ConfusionStats,
  type ConfusionTask,
  type Mix,
  type Score,
  type WeekScore,
} from '../confusionStats';
import { adjectives, lexemes, sentences } from '../data';
import { CASE_LABELS } from '../labels';
import type { Case } from '../types';

const dict = { lexemes, adjectives };

const answers = (n: number) =>
  `${n} ${tp(n, { ru: ['ответ', 'ответа', 'ответов'], pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'] })}`;

/** «Где? (Miejscownik, Narzędnik)»; у наборов, где падеж у сторон один, — только название. */
function sideName(c: Confusion, i: number): string {
  const s = c.sides[i];
  const cases = s.cases.map((x) => CASE_LABELS[x].pl).join(', ');
  return c.kind !== 'case' || cases === s.title ? s.title : `${s.title} (${cases})`;
}

function mixName(c: Confusion, mix: Mix, short = false): string {
  if (typeof mix === 'number') return short ? c.sides[mix].title : sideName(c, mix);
  switch (mix) {
    case 'base':
      return t({ ru: 'форма Mianownika', pl: 'forma Mianownika' });
    case 'gen':
      return t({ ru: 'форма Dopełniacza', pl: 'forma Dopełniacza' });
    case 'e-ending':
      return t({ ru: 'окончание -ę', pl: 'końcówka -ę' });
    case 'spelling':
      return t({ ru: 'опечатки и «хвостики»', pl: 'literówki i ogonki' });
    case 'other':
      return t({ ru: 'другие ошибки', pl: 'inne błędy' });
  }
}

/** Что на что меняешь: «нужно → поставил», с числом ошибок. */
function Mixes({ c, report }: { c: Confusion; report: ConfusionReport }) {
  const rest = [
    { mix: 'other' as const, count: report.other },
    { mix: 'spelling' as const, count: report.spelling },
  ].filter((x) => x.count > 0);
  if (!report.mixes.length && !rest.length)
    return <p className="text-sm text-slate-500">{t({ ru: 'Ошибок нет.', pl: 'Brak błędów.' })}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {report.mixes.slice(0, 5).map((m) => (
        <li key={`${m.side}-${m.mix}`} className="flex items-baseline justify-between gap-3">
          <span>
            {sideName(c, m.side)} <span className="text-slate-400">→</span>{' '}
            <span className="font-medium">{mixName(c, m.mix)}</span>
          </span>
          <span className="tabular-nums text-slate-600">{m.count}</span>
        </li>
      ))}
      {rest.map((x) => (
        <li key={x.mix} className="flex items-baseline justify-between gap-3 text-slate-500">
          <span>{mixName(c, x.mix)}</span>
          <span className="tabular-nums">{x.count}</span>
        </li>
      ))}
    </ul>
  );
}

/** Пометки у триггеров в данных — по-русски: «na (где?)»; в польском интерфейсе — по-польски или без них. */
const trapName = (w: string) =>
  getLang() === 'pl'
    ? w.replace('(где?)', '(gdzie?)').replace('(куда?)', '(dokąd?)').replace(/\s*\([^)]*[а-яё][^)]*\)/gi, '')
    : w;

const Label = ({ children, hint }: { children: string; hint?: string }) => (
  <h4 className="text-sm font-medium text-slate-700">
    {children} {hint && <span className="font-normal text-slate-500">{hint}</span>}
  </h4>
);

/** Точность по неделям: один ряд столбиков, подпись — процент; бледный — мало ответов. */
function Weeks({ weeks }: { weeks: WeekScore[] }) {
  const fmt = new Intl.DateTimeFormat(getLang(), { day: 'numeric', month: 'numeric' });
  return (
    <div className="flex gap-1.5" role="list">
      {weeks.map((w) => {
        const range = `${fmt.format(w.from)}–${fmt.format(w.to)}`;
        const tip = w.total
          ? `${range}: ${pct(accuracy(w))} (${w.correct} ${t({ ru: 'из', pl: 'z' })} ${w.total})`
          : `${range}: ${t({ ru: 'нет ответов', pl: 'brak odpowiedzi' })}`;
        return (
          <div key={w.from} role="listitem" title={tip} aria-label={tip} className="group min-w-0 max-w-16 flex-1 text-center">
            <div className="flex h-20 flex-col justify-end border-b border-slate-200">
              <span className="text-xs tabular-nums text-slate-600">{w.total ? pct(accuracy(w)) : '—'}</span>
              {w.total > 0 && (
                <div
                  className={`mx-auto w-5 rounded-t transition-colors ${
                    w.total < MIN_ANSWERS ? 'bg-brand-200' : 'bg-brand-600 group-hover:bg-brand-800'
                  }`}
                  style={{ height: `${Math.max(accuracy(w) * 75, 2)}%` }}
                />
              )}
            </div>
            <span className="text-[11px] tabular-nums text-slate-400">{fmt.format(w.to)}</span>
          </div>
        );
      })}
    </div>
  );
}

const sentencesById = new Map(sentences.map((s) => [s.id, s]));

/** Ошибка в своём предложении: зачёркнутый ответ и правильная форма. */
function Mistake({ task }: { task: ConfusionTask }) {
  const s = sentencesById.get(task.wrong[0].itemId);
  const named = task.wrong[0].mode === 'choose-case';
  const show = (v: string) => (named ? (CASE_LABELS[v as Case]?.pl ?? v) : v);
  const fix = (a: Attempt) => (
    <>
      <s className="text-rose-600">{show(a.given) || '—'}</s> <b className="text-emerald-700">{show(a.expected)}</b>
    </>
  );
  if (!s)
    return (
      <li>
        {task.wrong.map((a) => (
          <span key={a.id}>{fix(a)} </span>
        ))}
      </li>
    );
  const slot = (idx: number) => {
    const a = task.wrong.find((x) => x.slot === idx);
    if (!a) return s.slots[idx]?.answer;
    return named ? <b>{s.slots[idx]?.answer}</b> : fix(a);
  };
  return (
    <li>
      <span lang="pl">
        {s.text.split(/(\{\d+\})/).map((part, i) => {
          const m = part.match(/^\{(\d+)\}$/);
          return <Fragment key={i}>{m ? slot(Number(m[1])) : part}</Fragment>;
        })}
      </span>
      {named && <> · {fix(task.wrong[0])}</>}
    </li>
  );
}

const bucket = (key: string, s: Score) => (s.total ? { key, ...s, accuracy: accuracy(s) } : undefined);

function Row({ s, onTrain }: { s: ConfusionStats; onTrain: () => void }) {
  const { confusion: c, report: r } = s;
  const top = r.mixes[0];
  const now = accuracy(r.score);
  const was = s.before && accuracy(s.before);
  const diff = was === undefined ? 0 : Math.round(now * 100) - Math.round(was * 100);
  return (
    <details className="group/row">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm">
        <span className="min-w-0">
          <span className="block font-medium">{c.title}</span>
          <span className="block text-slate-500">
            {top
              ? t({
                  ru: `чаще всего вместо «${c.sides[top.side].title}» — «${mixName(c, top.mix, true)}» (${top.count})`,
                  pl: `najczęściej zamiast „${c.sides[top.side].title}” — „${mixName(c, top.mix, true)}” (${top.count})`,
                })
              : r.score.correct < r.score.total
                ? t({ ru: 'это не путаешь, ошибки другие', pl: 'tego nie mylisz, błędy są inne' })
                : t({ ru: 'без ошибок', pl: 'bez błędów' })}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-right">
            <span className="block text-base font-semibold tabular-nums">{pct(now)}</span>
            {was !== undefined && (
              <span className="block text-xs tabular-nums text-slate-500">
                {diff > 0 ? '↑ ' : diff < 0 ? '↓ ' : ''}
                {t({ ru: 'было', pl: 'było' })} {pct(was)}
              </span>
            )}
          </span>
          <span className="text-slate-400 transition group-open/row:rotate-180">▾</span>
        </span>
      </summary>
      <div className="space-y-5 pb-5">
        <p className="text-xs text-slate-500">
          {s.recent
            ? t({ ru: 'За последние 2 недели', pl: 'Ostatnie 2 tygodnie' })
            : t({
                ru: 'За всё время (за последние 2 недели мало ответов)',
                pl: 'Cały okres (w ostatnich 2 tygodniach mało odpowiedzi)',
              })}
          : {answers(r.score.total)}
        </p>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <Label>{t({ ru: 'По сторонам', pl: 'Według stron' })}</Label>
            <AccuracyBars
              rows={c.sides.map((x, i) => ({ key: String(i), label: x.title, bucket: bucket(String(i), r.sides[i]) }))}
            />
          </div>
          <div className="space-y-2">
            <Label hint={t({ ru: '(нужно → поставил)', pl: '(potrzebne → wpisane)' })}>
              {t({ ru: 'Что путаешь', pl: 'Co mylisz' })}
            </Label>
            <Mixes c={c} report={r} />
          </div>
          <div className="space-y-2">
            <Label
              hint={t({
                ru: `(бледный столбик — меньше ${MIN_ANSWERS} ответов)`,
                pl: `(blady słupek — mniej niż ${MIN_ANSWERS} odpowiedzi)`,
              })}
            >
              {t({ ru: 'По неделям', pl: 'Tygodniami' })}
            </Label>
            <Weeks weeks={s.weeks} />
          </div>
          {r.traps.length > 0 && (
            <div className="space-y-2">
              <Label hint={t({ ru: '(ошибок из ответов)', pl: '(błędów z odpowiedzi)' })}>
                {t({ ru: 'Где спотыкаешься', pl: 'Gdzie się potykasz' })}
              </Label>
              <ul className="flex flex-wrap gap-1.5 text-sm">
                {r.traps.slice(0, 6).map((w) => (
                  <li key={w.word} className="rounded-full bg-slate-100 px-2.5 py-0.5">
                    {trapName(w.word)}{' '}
                    <span className="tabular-nums text-slate-500">
                      {w.wrong} {t({ ru: 'из', pl: 'z' })} {w.total}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {s.mistakes.length > 0 && (
          <div className="space-y-2">
            <Label>{t({ ru: 'Последние ошибки', pl: 'Ostatnie błędy' })}</Label>
            <ul className="space-y-1 text-sm">
              {s.mistakes.map((x) => (
                <Mistake key={x.wrong[0].id} task={x} />
              ))}
            </ul>
          </div>
        )}
        <button
          onClick={onTrain}
          className="rounded-lg border border-brand-600 px-3 py-1 text-sm text-brand-700 hover:bg-brand-50"
        >
          {t({ ru: 'Тренировать набор', pl: 'Ćwicz ten zestaw' })}
        </button>
      </div>
    </details>
  );
}

/** Карточка «Частая путаница» в статистике падежей (SPEC §7). */
export function ConfusionStatsCard({ attempts, onTrain }: { attempts: Attempt[]; onTrain: (c: Confusion) => void }) {
  const { shown, few } = useMemo(() => {
    const all = CONFUSIONS.map((c) => confusionStats(attempts, c, dict));
    return {
      shown: all
        .filter((s) => s.report.score.total >= MIN_ANSWERS)
        .sort((a, b) => accuracy(a.report.score) - accuracy(b.report.score)),
      few: all.filter((s) => s.report.score.total < MIN_ANSWERS),
    };
  }, [attempts]);
  return (
    <Card
      title={t({ ru: 'Частая путаница', pl: 'Częste pomyłki' })}
      hint={t({
        ru: 'Наборы из тренировки, худшие сверху. Считаются все ответы на правила набора, даже если подход был не по нему; одно правило бывает в двух наборах.',
        pl: 'Zestawy z treningu, najsłabsze na górze. Liczą się wszystkie odpowiedzi na reguły zestawu, także z innych serii; jedna reguła może być w dwóch zestawach.',
      })}
    >
      {shown.length > 0 && (
        <div className="divide-y divide-slate-100">
          {shown.map((s) => (
            <Row key={s.confusion.id} s={s} onTrain={() => onTrain(s.confusion)} />
          ))}
        </div>
      )}
      {few.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-slate-500">
            {t({
              ru: `Пока мало ответов (нужно хотя бы ${MIN_ANSWERS}) — начни тренировать:`,
              pl: `Na razie za mało odpowiedzi (potrzeba co najmniej ${MIN_ANSWERS}) — zacznij ćwiczyć:`,
            })}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {few.map((s) => (
              <button
                key={s.confusion.id}
                onClick={() => onTrain(s.confusion)}
                className="rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:border-slate-400"
              >
                {s.confusion.title} <span className="tabular-nums text-slate-400">{s.report.score.total}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

/** Итог подхода по набору: сколько верно на каждой стороне и что на что поменял. */
export function ConfusionSessionNote({ confusion: c, attempts }: { confusion: Confusion; attempts: Attempt[] }) {
  const report = useMemo(() => confusionReport(c, confusionTasks(flatAttempts(attempts), c, dict)), [c, attempts]);
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">{c.title}</h2>
      <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {report.sides.map(
          (s, i) =>
            s.total > 0 && (
              <li key={i}>
                {c.sides[i].title}{' '}
                <b className="tabular-nums">
                  {s.correct} / {s.total}
                </b>
              </li>
            ),
        )}
      </ul>
      {report.score.correct < report.score.total && (
        <div className="space-y-1.5">
          <Label hint={t({ ru: '(нужно → поставил)', pl: '(potrzebne → wpisane)' })}>
            {t({ ru: 'Что перепутал', pl: 'Co się pomyliło' })}
          </Label>
          <Mixes c={c} report={report} />
        </div>
      )}
    </section>
  );
}
