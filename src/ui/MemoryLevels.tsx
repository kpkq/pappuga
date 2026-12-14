import { useState, type ReactNode } from 'react';
import { getLang, t, tp } from '../core/i18n';
import { MEMORY_LEVELS, type DayLevels, type LevelThresholds, type MemoryLevel } from '../core/stats/levels';
import { Card } from './stats';

/**
 * «Уровни памяти» и «Динамика» на странице статистики (SPEC §11, §12.6) — общие для модулей.
 * Цвета — одна шкала бренда от светлого (изучается) к самому тёмному (навсегда);
 * ошибки — жёлтым клювом, новые — серым. Каждый уровень всегда подписан текстом.
 */
const LEVEL_CLS: Record<MemoryLevel, string> = {
  new: 'bg-slate-200',
  error: 'bg-beak-500',
  learning: 'bg-brand-200',
  almost: 'bg-brand-400',
  known: 'bg-brand-600',
  solid: 'bg-brand-800',
  forever: 'bg-crest-900',
};

const days = (n: number) => `${n} ${tp(n, { ru: ['день', 'дня', 'дней'], pl: ['dzień', 'dni', 'dni'] })}`;
/** Шаги серии — верные ответы в срок (SPEC §8: ответ раньше срока не засчитывается). */
const times = (n: number) => `${n} ${tp(n, { ru: ['раз', 'раза', 'раз'], pl: ['raz', 'razy', 'razy'] })}`;

function levelInfo(th: LevelThresholds, knownMarks: boolean): Record<MemoryLevel, { label: string; hint: string }> {
  return {
    new: {
      label: t({ ru: 'Новые', pl: 'Nowe' }),
      hint: t({ ru: 'ещё не отвечал', pl: 'jeszcze bez odpowiedzi' }),
    },
    error: {
      label: t({ ru: 'Ошибки', pl: 'Błędy' }),
      hint: t({
        ru: 'неверных ответов за сегодня, повторные тоже',
        pl: 'błędnych odpowiedzi dzisiaj, powtórne też',
      }),
    },
    learning: {
      label: t({ ru: 'Изучается', pl: 'W nauce' }),
      hint: t({
        ru: 'только начато или недавно ошибся',
        pl: 'dopiero zaczęte lub niedawny błąd',
      }),
    },
    almost: {
      label: t({ ru: 'Почти выучено', pl: 'Prawie opanowane' }),
      hint: t({
        ru: 'ещё один верный ответ в срок — и выучено',
        pl: 'jeszcze jedna poprawna odpowiedź w terminie i opanowane',
      }),
    },
    known: {
      label: t({ ru: 'Выучено', pl: 'Opanowane' }),
      hint: t({
        ru: `верно в срок ${times(th.known)} подряд и больше`,
        pl: `poprawnie w terminie ${times(th.known)} z rzędu lub więcej`,
      }),
    },
    solid: {
      label: t({ ru: 'Закреплено', pl: 'Utrwalone' }),
      hint: t({
        ru: `в срок ${times(th.solid)} подряд и больше, повторение раз в ${days(th.maxInterval)}`,
        pl: `w terminie ${times(th.solid)} z rzędu lub więcej, powtórka co ${days(th.maxInterval)}`,
      }),
    },
    forever: {
      label: t({ ru: 'Навсегда', pl: 'Na zawsze' }),
      hint: t({
        ru: `в срок ${times(th.forever)} подряд и больше${knownMarks ? ' или «Уже знаю»' : ''}`,
        pl: `w terminie ${times(th.forever)} z rzędu lub więcej${knownMarks ? ' albo „Już znam”' : ''}`,
      }),
    },
  };
}

const LEARNED: MemoryLevel[] = ['known', 'solid', 'forever'];
/** Уровни заданий (без счётчика ошибок) — они делят все задания между собой. */
const TASK_LEVELS = MEMORY_LEVELS.filter((l) => l !== 'error');
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

/** Сколько заданий можно отправить в «Тренировать эти» за раз. */
const TRAIN_LIMIT = 30;
/** Сколько заданий показывать в раскрытом уровне. */
const LIST_LIMIT = 50;

/** Сводка тренировки по выбранному уровню: показ списка и кнопка «Тренировать эти». */
export interface LevelItems {
  /** Строка списка; без неё уровни не раскрываются */
  render: (id: string) => ReactNode;
  /** Какие из id можно тренировать (например, без «Уже знаю») */
  trainable?: (id: string) => boolean;
  onTrain?: (ids: string[]) => void;
}

/** Выбор над блоками уровней и динамики (тема, навык): подпись и сам контрол. */
export function LevelsToolbar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-600">{label}</span>
      {children}
    </div>
  );
}

/** Изменение за сегодня по уровням: конец сегодняшнего дня минус конец вчерашнего. */
function todayDelta(history: DayLevels[] | undefined): Record<MemoryLevel, number> | null {
  if (!history || history.length < 2) return null;
  const now = history[history.length - 1].counts;
  const prev = history[history.length - 2].counts;
  return Object.fromEntries(MEMORY_LEVELS.map((l) => [l, now[l] - prev[l]])) as Record<MemoryLevel, number>;
}

/** «+3» / «−2» за сегодня; ноль не показываем. */
function Delta({ n, className = '' }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      title={t({ ru: 'за сегодня', pl: 'dzisiaj' })}
      className={`rounded px-1 text-xs tabular-nums ${n > 0 ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'} ${className}`}
    >
      {signed(n)}
    </span>
  );
}

export function MemoryLevelsCard({
  levels,
  th,
  knownMarks = false,
  items,
  history,
  errorsNote,
}: {
  levels: Record<MemoryLevel, string[]>;
  th: LevelThresholds;
  /** У модуля есть отметки «Уже знаю» — упомянуть их в «Навсегда» */
  knownMarks?: boolean;
  items?: LevelItems;
  /** Динамика того же набора — для «+N за сегодня» */
  history?: DayLevels[];
  /** Пояснение к строке «Ошибки» (например, что есть ошибки и в других наборах) */
  errorsNote?: string;
}) {
  const [open, setOpen] = useState<MemoryLevel | null>(null);
  const info = levelInfo(th, knownMarks);
  const total = TASK_LEVELS.reduce((n, l) => n + levels[l].length, 0);
  if (!total) return null;
  const learned = levels.known.length + levels.solid.length + levels.forever.length;
  const delta = todayDelta(history);
  // «Ошибки» — не уровень, а неверные ответы за сегодня (из динамики)
  const errorsToday = history?.length ? history[history.length - 1].counts.error : null;
  const learnedToday = delta ? LEARNED.reduce((n, l) => n + delta[l], 0) : 0;

  return (
    <Card
      title={t({ ru: 'Уровни памяти', pl: 'Poziomy pamięci' })}
      hint={
        t({ ru: `Выучено и выше — ${learned} из ${total}`, pl: `Opanowane i wyżej — ${learned} z ${total}` }) +
        (learnedToday
          ? t({ ru: ` (${signed(learnedToday)} сегодня).`, pl: ` (${signed(learnedToday)} dziś).` })
          : '.') +
        (items ? t({ ru: ' Нажми на уровень, чтобы увидеть список.', pl: ' Kliknij poziom, aby zobaczyć listę.' }) : '')
      }
    >
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {[...TASK_LEVELS]
          .reverse()
          .map(
            (l) =>
              levels[l].length > 0 && (
                <div
                  key={l}
                  className={LEVEL_CLS[l]}
                  style={{ width: `${(levels[l].length / total) * 100}%` }}
                  title={`${info[l].label}: ${levels[l].length}`}
                />
              ),
          )}
      </div>
      <ul className="divide-y divide-slate-100">
        {MEMORY_LEVELS.map((l) => {
          if (l === 'error' && errorsToday === null) return null;
          const ids = l === 'error' ? [] : levels[l];
          const n = l === 'error' ? (errorsToday ?? 0) : ids.length;
          const expandable = !!items && ids.length > 0;
          const isOpen = expandable && open === l;
          const trainIds = items?.onTrain
            ? ids.filter((id) => items.trainable?.(id) ?? true).slice(0, TRAIN_LIMIT)
            : [];
          const row = (
            <>
              <span
                className={`text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''} ${expandable ? '' : 'invisible'}`}
              >
                ▸
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-medium text-slate-800">
                  <span className={`inline-block size-2.5 shrink-0 rounded-full ${LEVEL_CLS[l]}`} />
                  {info[l].label}
                </span>
                <span className="block text-xs text-slate-500">
                  {info[l].hint}
                  {l === 'error' && errorsNote && <span className="block text-slate-700">{errorsNote}</span>}
                </span>
              </span>
              <span className={l === 'error' ? '' : 'h-3 rounded-full bg-slate-100'}>
                {n > 0 && l !== 'error' && (
                  <span
                    className={`block h-full rounded-full ${LEVEL_CLS[l]}`}
                    style={{ width: `${Math.max((n / total) * 100, 1.5)}%` }}
                  />
                )}
              </span>
              <span className="flex items-center justify-end gap-1 tabular-nums text-slate-700">
                {delta && l !== 'error' && <Delta n={delta[l]} />}
                {n}
              </span>
            </>
          );
          const grid =
            'grid w-full grid-cols-[1rem_8.5rem_1fr_4.5rem] items-center gap-2 rounded text-left text-sm sm:grid-cols-[1rem_15rem_1fr_5rem]';
          return (
            <li key={l} className="py-1.5">
              {expandable ? (
                <button
                  onClick={() => setOpen(isOpen ? null : l)}
                  aria-expanded={isOpen}
                  className={`${grid} hover:bg-slate-50`}
                >
                  {row}
                </button>
              ) : (
                <div className={grid}>{row}</div>
              )}
              {isOpen && items && (
                <div className="mt-2 space-y-2 border-l-2 border-slate-100 pl-4">
                  <ul className="space-y-0.5 text-sm">
                    {ids.slice(0, LIST_LIMIT).map((id) => (
                      <li key={id}>{items.render(id)}</li>
                    ))}
                  </ul>
                  {n > LIST_LIMIT && (
                    <p className="text-xs text-slate-500">
                      {t({ ru: 'и ещё', pl: 'i jeszcze' })} {n - LIST_LIMIT}
                    </p>
                  )}
                  {trainIds.length > 0 && (
                    <button
                      onClick={() => items.onTrain?.(trainIds)}
                      className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
                    >
                      {t({ ru: 'Тренировать эти', pl: 'Ćwicz te' })} ({trainIds.length})
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Уровни на графике снизу вверх: самые прочные — у основания. Новые не рисуем. */
const STACK: MemoryLevel[] = ['forever', 'solid', 'known', 'almost', 'learning'];
/** Легенда графика: уровни сверху вниз и отдельно ошибки за день (другая величина — ответы, а не задания). */
const LEGEND: MemoryLevel[] = [...[...STACK].reverse(), 'error'];

const fmtDay = (ts: number) =>
  new Date(ts).toLocaleDateString(getLang() === 'pl' ? 'pl-PL' : 'ru-RU', {
    day: 'numeric',
    month: 'short',
  });

const sum = (d: DayLevels, ls: MemoryLevel[]) => ls.reduce((n, l) => n + d.counts[l], 0);

export function MemoryHistoryCard({
  history,
  th,
  knownMarks = false,
}: {
  history: DayLevels[];
  th: LevelThresholds;
  /** У модуля есть отметки «Уже знаю» — сказать, что в динамике их нет */
  knownMarks?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Фильтр уровней, как легенда в Grafana: пусто — все; клик — только этот; Ctrl/⌘/Shift — добавить или убрать
  const [picked, setPicked] = useState<ReadonlySet<MemoryLevel>>(new Set());
  if (history.length === 0) return null;
  const info = levelInfo(th, knownMarks);
  const last = history.length - 1;
  const shown = history[hover ?? last];
  // ошибки — число ответов, с уровнями не складываются: выбраны ошибки — на графике только они
  const series: MemoryLevel[] = picked.has('error')
    ? ['error']
    : picked.size
      ? STACK.filter((l) => picked.has(l))
      : STACK;
  const max = Math.max(1, ...history.map((d) => sum(d, series)));
  const pick = (l: MemoryLevel, add: boolean) => {
    let next: Set<MemoryLevel>;
    if (add && l !== 'error' && !picked.has('error')) {
      next = new Set(picked);
      if (next.has(l)) next.delete(l);
      else next.add(l);
    } else next = picked.size === 1 && picked.has(l) ? new Set() : new Set([l]);
    setPicked(next.size === STACK.length ? new Set() : next);
  };
  // изменение за неделю: с концом дня неделю назад (или с первым днём графика)
  const base = history[Math.max(0, last - 7)];
  const now = history[last];
  const learnedNow = sum(now, LEARNED);
  const startedNow = sum(now, STACK);

  return (
    <Card
      title={t({ ru: 'Динамика', pl: 'Postępy w czasie' })}
      hint={
        t({ ru: 'Сколько было на каждом уровне в конце дня.', pl: 'Ile było na każdym poziomie na koniec dnia.' }) +
        (knownMarks
          ? t({
              ru: ' Отметки «Уже знаю» здесь не учитываются — у них нет даты.',
              pl: ' Oznaczenia „Już znam” nie są tu liczone — nie mają daty.',
            })
          : '')
      }
    >
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>
          {t({ ru: 'Выучено и выше', pl: 'Opanowane i wyżej' })}: <b className="tabular-nums">{learnedNow}</b>{' '}
          <span className="tabular-nums text-slate-500">
            ({signed(learnedNow - sum(base, LEARNED))} {t({ ru: 'за 7 дней', pl: 'w 7 dni' })})
          </span>
        </span>
        <span>
          {t({ ru: 'Начато', pl: 'Rozpoczęte' })}: <b className="tabular-nums">{startedNow}</b>{' '}
          <span className="tabular-nums text-slate-500">
            ({signed(startedNow - sum(base, STACK))} {t({ ru: 'за 7 дней', pl: 'w 7 dni' })})
          </span>
        </span>
      </div>

      {/* Сводка дня под курсором (по умолчанию — сегодня); она же легенда и фильтр уровней */}
      <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-medium text-slate-800">
            {hover === null || hover === last ? t({ ru: 'Сегодня', pl: 'Dziś' }) : fmtDay(shown.day)}
            <span className="font-normal text-slate-500">
              {' '}
              ·{' '}
              {picked.has('error')
                ? `${t({ ru: 'ошибок', pl: 'błędów' })} ${shown.counts.error}`
                : picked.size
                  ? `${t({ ru: 'выбрано', pl: 'wybrane' })} ${sum(shown, series)}`
                  : `${t({ ru: 'начато', pl: 'rozpoczęte' })} ${sum(shown, STACK)}`}
            </span>
          </span>
          {picked.size ? (
            <button onClick={() => setPicked(new Set())} className="text-brand-700 hover:underline">
              {t({ ru: 'Показать все', pl: 'Pokaż wszystkie' })}
            </button>
          ) : (
            <span className="text-slate-400">
              {t({ ru: 'нажми на уровень — только он', pl: 'kliknij poziom — tylko on' })}
              <span className="hidden sm:inline">{t({ ru: '; Ctrl — несколько', pl: '; Ctrl — kilka' })}</span>
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-x-1 gap-y-1">
          {LEGEND.map((l) => {
            const on = picked.size ? picked.has(l) : l !== 'error';
            return (
              <button
                key={l}
                onClick={(e) => pick(l, e.ctrlKey || e.metaKey || e.shiftKey)}
                aria-pressed={picked.has(l)}
                className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-slate-200 ${
                  picked.has(l) ? 'bg-white ring-1 ring-slate-300' : ''
                } ${on ? '' : 'opacity-40'}`}
              >
                <span className={`inline-block size-2 rounded-full ${LEVEL_CLS[l]}`} />
                {info[l].label} <span className="tabular-nums">{shown.counts[l]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pl-8">
        <div className="relative">
          <span className="absolute -left-8 -top-1.5 w-7 text-right text-xs tabular-nums text-slate-400">{max}</span>
          <span className="absolute -bottom-1.5 -left-8 w-7 text-right text-xs tabular-nums text-slate-400">0</span>
          <div
            className="relative flex h-40 items-end gap-0.5 border-b border-slate-300"
            onMouseLeave={() => setHover(null)}
            role="img"
            aria-label={
              picked.size
                ? t({
                    ru: `График по дням: ${series.map((l) => `${info[l].label} ${now.counts[l]}`).join(', ')}`,
                    pl: `Wykres dzienny: ${series.map((l) => `${info[l].label} ${now.counts[l]}`).join(', ')}`,
                  })
                : t({
                    ru: `График по дням: выучено и выше ${learnedNow}, начато ${startedNow}`,
                    pl: `Wykres dzienny: opanowane i wyżej ${learnedNow}, rozpoczęte ${startedNow}`,
                  })
            }
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
            {history.map((d, i) => {
              const total = sum(d, series);
              const visible = series.filter((l) => d.counts[l] > 0);
              return (
                <div
                  key={d.day}
                  className={`flex h-full min-w-0 flex-1 cursor-default flex-col-reverse rounded-t ${hover === i ? 'bg-slate-100' : ''}`}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setHover(i)}
                >
                  <div className="flex flex-col-reverse gap-0.5" style={{ height: `${(total / max) * 100}%` }}>
                    {visible.map((l, j) => (
                      <div
                        key={l}
                        className={`${LEVEL_CLS[l]} ${j === visible.length - 1 ? 'rounded-t' : ''}`}
                        style={{
                          flexGrow: d.counts[l],
                          flexBasis: 0,
                          minHeight: 1,
                        }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-400">
          <span>{fmtDay(history[0].day)}</span>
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
                {LEGEND.map((l) => (
                  <th key={l} className="px-1 py-1 font-normal">
                    {info[l].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...history].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="py-1 pr-2 text-left text-slate-600">{fmtDay(d.day)}</td>
                  {LEGEND.map((l) => (
                    <td key={l} className="px-1 py-1">
                      {d.counts[l]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
