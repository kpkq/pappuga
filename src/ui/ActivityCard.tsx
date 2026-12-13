import { useState } from 'react';
import { getLang, t, tp } from '../core/i18n';
import type { DayActivity } from '../core/stats/activity';
import { Card, pct } from './stats';

/**
 * «Активность» (SPEC §7, §12.6): сколько заданий решено по дням, верные и ошибки столбиком.
 * Цвета — как у уровней: верно — красный бренда, ошибки — жёлтый клюв; подписи всегда текстом.
 */
const fmtDay = (ts: number) =>
  new Date(ts).toLocaleDateString(getLang() === 'pl' ? 'pl-PL' : 'ru-RU', { day: 'numeric', month: 'short' });

const tasks = (n: number) =>
  `${n} ${tp(n, { ru: ['задание', 'задания', 'заданий'], pl: ['zadanie', 'zadania', 'zadań'] })}`;

/** Части сводки дня — в одном flex-ряду с датой, чтобы ряд не перестраивался при наведении. */
function DaySummary({ d }: { d: DayActivity }) {
  const wrong = d.total - d.correct;
  if (!d.total) return <span className="text-slate-500">{t({ ru: 'занятий не было', pl: 'bez nauki' })}</span>;
  return (
    <>
      <b className="tabular-nums text-slate-900">{tasks(d.total)}</b>
      <span className="flex items-center gap-1.5">
        <span className="inline-block size-2 rounded-full bg-brand-600" />
        {t({ ru: 'верно', pl: 'poprawnie' })} <span className="tabular-nums">{d.correct}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block size-2 rounded-full bg-beak-500" />
        {t({ ru: 'ошибки', pl: 'błędy' })} <span className="tabular-nums">{wrong}</span>
      </span>
      <span className="tabular-nums text-slate-500">{pct(d.correct / d.total)}</span>
    </>
  );
}

export function ActivityCard({ days }: { days: DayActivity[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!days.length) return null;
  const last = days.length - 1;
  const shown = days[hover ?? last];
  const max = Math.max(1, ...days.map((d) => d.total));
  const week = days.slice(-7).reduce((n, d) => n + d.total, 0);

  return (
    <Card
      title={t({ ru: 'Активность', pl: 'Aktywność' })}
      hint={t({
        ru: `Сколько заданий решено по дням. За 7 дней — ${week}.`,
        pl: `Ile zadań rozwiązano w poszczególne dni. W 7 dni — ${week}.`,
      })}
    >
      {/*
        Сводка дня под курсором (по умолчанию — сегодня). Высота с запасом на две строки на узком экране
        и на одну на широком — иначе при наведении на другой день график прыгает вниз.
      */}
      <div className="flex min-h-[3.75rem] flex-wrap content-center items-center gap-x-3 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:min-h-[2.25rem]">
        <span className="font-medium text-slate-800">
          {hover === null || hover === last ? t({ ru: 'Сегодня', pl: 'Dziś' }) : fmtDay(shown.day)}:
        </span>
        <DaySummary d={shown} />
      </div>

      <div className="pl-8">
        <div className="relative">
          <span className="absolute -left-8 -top-1.5 w-7 text-right text-xs tabular-nums text-slate-400">{max}</span>
          <span className="absolute -bottom-1.5 -left-8 w-7 text-right text-xs tabular-nums text-slate-400">0</span>
          <div
            className="relative flex h-28 items-end gap-0.5 border-b border-slate-300"
            onMouseLeave={() => setHover(null)}
            role="img"
            aria-label={t({
              ru: `Заданий по дням; сегодня ${days[last].total}, за 7 дней ${week}`,
              pl: `Zadania według dni; dziś ${days[last].total}, w 7 dni ${week}`,
            })}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
            {days.map((d, i) => {
              const wrong = d.total - d.correct;
              return (
                <div
                  key={d.day}
                  className={`flex h-full min-w-0 flex-1 cursor-default flex-col-reverse rounded-t ${hover === i ? 'bg-slate-100' : ''}`}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setHover(i)}
                >
                  {d.total > 0 && (
                    <div className="flex flex-col-reverse gap-0.5" style={{ height: `${(d.total / max) * 100}%` }}>
                      {d.correct > 0 && (
                        <div
                          className={`bg-brand-600 ${wrong ? '' : 'rounded-t'}`}
                          style={{ flexGrow: d.correct, flexBasis: 0, minHeight: 1 }}
                        />
                      )}
                      {wrong > 0 && (
                        <div
                          className="rounded-t bg-beak-500"
                          style={{ flexGrow: wrong, flexBasis: 0, minHeight: 1 }}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-400">
          <span>{fmtDay(days[0].day)}</span>
          <span>{t({ ru: 'сегодня', pl: 'dziś' })}</span>
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-slate-500 hover:text-slate-800">
          {t({ ru: 'Таблицей', pl: 'Jako tabela' })}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 pr-2 text-left font-normal">{t({ ru: 'День', pl: 'Dzień' })}</th>
                <th className="px-1 py-1 font-normal">{t({ ru: 'Заданий', pl: 'Zadań' })}</th>
                <th className="px-1 py-1 font-normal">{t({ ru: 'Верно', pl: 'Poprawnie' })}</th>
                <th className="px-1 py-1 font-normal">{t({ ru: 'Ошибки', pl: 'Błędy' })}</th>
                <th className="px-1 py-1 font-normal">{t({ ru: 'Точность', pl: 'Trafność' })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...days]
                .reverse()
                .filter((d) => d.total)
                .map((d) => (
                  <tr key={d.day}>
                    <td className="py-1 pr-2 text-left text-slate-600">{fmtDay(d.day)}</td>
                    <td className="px-1 py-1">{d.total}</td>
                    <td className="px-1 py-1">{d.correct}</td>
                    <td className="px-1 py-1">{d.total - d.correct}</td>
                    <td className="px-1 py-1">{pct(d.correct / d.total)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
