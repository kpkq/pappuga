import { useState } from 'react';
import { getLang, t, tp } from '../../../core/i18n';
import { Card } from '../../../ui/stats';
import { chunksById } from '../data';
import { phrases } from '../labels';
import { MEMORY_LEVELS, type DayLevels, type LevelThresholds, type MemoryLevel } from '../stats';

/**
 * «Уровни памяти» и «Динамика» во вкладке «Чанки» статистики (SPEC §12.6).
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

function levelInfo(th: LevelThresholds): Record<MemoryLevel, { label: string; hint: string }> {
  return {
    new: {
      label: t({ ru: 'Новые', pl: 'Nowe' }),
      hint: t({ ru: 'ещё не отвечал', pl: 'jeszcze bez odpowiedzi' }),
    },
    error: {
      label: t({ ru: 'Ошибки', pl: 'Błędy' }),
      hint: t({
        ru: 'последний ответ неверный',
        pl: 'ostatnia odpowiedź błędna',
      }),
    },
    learning: {
      label: t({ ru: 'Изучается', pl: 'W nauce' }),
      hint: t({
        ru: 'первые верные ответы',
        pl: 'pierwsze poprawne odpowiedzi',
      }),
    },
    almost: {
      label: t({ ru: 'Почти выучено', pl: 'Prawie opanowane' }),
      hint: t({
        ru: 'ещё один верный день — и выучено',
        pl: 'jeszcze jeden dobry dzień i opanowane',
      }),
    },
    known: {
      label: t({ ru: 'Выучено', pl: 'Opanowane' }),
      hint: t({
        ru: `верно ${days(th.known)} подряд и больше`,
        pl: `poprawnie ${days(th.known)} z rzędu lub więcej`,
      }),
    },
    solid: {
      label: t({ ru: 'Закреплено', pl: 'Utrwalone' }),
      hint: t({
        ru: `${days(th.solid)} подряд и больше, повторение раз в ${days(th.maxInterval)}`,
        pl: `${days(th.solid)} z rzędu lub więcej, powtórka co ${days(th.maxInterval)}`,
      }),
    },
    forever: {
      label: t({ ru: 'Навсегда', pl: 'Na zawsze' }),
      hint: t({
        ru: `${days(th.forever)} подряд и больше или «Уже знаю»`,
        pl: `${days(th.forever)} z rzędu lub więcej albo „Już znam”`,
      }),
    },
  };
}

/** Сколько фраз можно отправить в «Тренировать эти» за раз. */
const TRAIN_LIMIT = 30;
/** Сколько фраз показывать в раскрытом уровне. */
const LIST_LIMIT = 50;

export function MemoryLevelsCard({
  levels,
  th,
  known,
  onTrain,
}: {
  levels: Record<MemoryLevel, string[]>;
  th: LevelThresholds;
  known: ReadonlySet<string>;
  onTrain: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState<MemoryLevel | null>(null);
  const info = levelInfo(th);
  const total = MEMORY_LEVELS.reduce((n, l) => n + levels[l].length, 0);
  if (!total) return null;
  const learned = levels.known.length + levels.solid.length + levels.forever.length;

  return (
    <Card
      title={t({ ru: 'Уровни памяти', pl: 'Poziomy pamięci' })}
      hint={t({
        ru: `Где сейчас все фразы: выучено и выше — ${learned} из ${total}. Нажми на уровень, чтобы увидеть фразы.`,
        pl: `Gdzie są teraz wszystkie zwroty: opanowane i wyżej — ${learned} z ${total}. Kliknij poziom, aby zobaczyć zwroty.`,
      })}
    >
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {[...MEMORY_LEVELS]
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
          const ids = levels[l];
          const n = ids.length;
          const isOpen = open === l;
          const trainIds = ids.filter((id) => !known.has(id)).slice(0, TRAIN_LIMIT);
          return (
            <li key={l} className="py-1.5">
              <button
                onClick={() => setOpen(isOpen ? null : l)}
                disabled={!n}
                aria-expanded={isOpen}
                className="grid w-full grid-cols-[1rem_8.5rem_1fr_2.5rem] items-center gap-2 rounded text-left text-sm enabled:hover:bg-slate-50 sm:grid-cols-[1rem_15rem_1fr_3rem]"
              >
                <span
                  className={`text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''} ${n ? '' : 'invisible'}`}
                >
                  ▸
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium text-slate-800">
                    <span className={`inline-block size-2.5 shrink-0 rounded-full ${LEVEL_CLS[l]}`} />
                    {info[l].label}
                  </span>
                  <span className="block text-xs text-slate-500">{info[l].hint}</span>
                </span>
                <span className="h-3 rounded-full bg-slate-100">
                  {n > 0 && (
                    <span
                      className={`block h-full rounded-full ${LEVEL_CLS[l]}`}
                      style={{ width: `${Math.max((n / total) * 100, 1.5)}%` }}
                    />
                  )}
                </span>
                <span className="text-right tabular-nums text-slate-700">{n}</span>
              </button>
              {isOpen && (
                <div className="mt-2 space-y-2 border-l-2 border-slate-100 pl-4">
                  <ul className="space-y-0.5 text-sm">
                    {ids.slice(0, LIST_LIMIT).map((id) => {
                      const c = chunksById.get(id);
                      return (
                        <li key={id}>
                          <b lang="pl">{c?.pl ?? id}</b>
                          {c && <span className="text-slate-500"> — {c.ru}</span>}
                          {known.has(id) && (
                            <span className="text-xs text-slate-400">
                              {' '}
                              · {t({ ru: '«Уже знаю»', pl: '„Już znam”' })}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {n > LIST_LIMIT && (
                    <p className="text-xs text-slate-500">
                      {t({ ru: 'и ещё', pl: 'i jeszcze' })} {phrases(n - LIST_LIMIT)}
                    </p>
                  )}
                  {trainIds.length > 0 && (
                    <button
                      onClick={() => onTrain(trainIds)}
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
const STACK: MemoryLevel[] = ['forever', 'solid', 'known', 'almost', 'learning', 'error'];
const LEARNED: MemoryLevel[] = ['known', 'solid', 'forever'];

const fmtDay = (ts: number) =>
  new Date(ts).toLocaleDateString(getLang() === 'pl' ? 'pl-PL' : 'ru-RU', {
    day: 'numeric',
    month: 'short',
  });

const sum = (d: DayLevels, ls: MemoryLevel[]) => ls.reduce((n, l) => n + d.counts[l], 0);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

export function MemoryHistoryCard({ history, th }: { history: DayLevels[]; th: LevelThresholds }) {
  const [hover, setHover] = useState<number | null>(null);
  if (history.length === 0) return null;
  const info = levelInfo(th);
  const last = history.length - 1;
  const shown = history[hover ?? last];
  const max = Math.max(1, ...history.map((d) => sum(d, STACK)));
  // изменение за неделю: с концом дня неделю назад (или с первым днём графика)
  const base = history[Math.max(0, last - 7)];
  const now = history[last];
  const learnedNow = sum(now, LEARNED);
  const startedNow = sum(now, STACK);

  return (
    <Card
      title={t({ ru: 'Динамика', pl: 'Postępy w czasie' })}
      hint={t({
        ru: 'Сколько фраз было на каждом уровне в конце дня. Отметки «Уже знаю» здесь не учитываются — у них нет даты.',
        pl: 'Ile zwrotów było na każdym poziomie na koniec dnia. Oznaczenia „Już znam” nie są tu liczone — nie mają daty.',
      })}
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

      {/* Сводка дня под курсором (по умолчанию — сегодня); она же легенда */}
      <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <div className="mb-1 font-medium text-slate-800">
          {hover === null || hover === last ? t({ ru: 'Сегодня', pl: 'Dziś' }) : fmtDay(shown.day)}
          <span className="font-normal text-slate-500">
            {' '}
            · {t({ ru: 'начато', pl: 'rozpoczęte' })} {sum(shown, STACK)}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {[...STACK].reverse().map((l) => (
            <span key={l} className="flex items-center gap-1.5">
              <span className={`inline-block size-2 rounded-full ${LEVEL_CLS[l]}`} />
              {info[l].label} <span className="tabular-nums">{shown.counts[l]}</span>
            </span>
          ))}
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
            aria-label={t({
              ru: `График по дням: выучено и выше ${learnedNow}, начато ${startedNow}`,
              pl: `Wykres dzienny: opanowane i wyżej ${learnedNow}, rozpoczęte ${startedNow}`,
            })}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
            {history.map((d, i) => {
              const total = sum(d, STACK);
              const visible = STACK.filter((l) => d.counts[l] > 0);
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
                {[...STACK].reverse().map((l) => (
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
                  {[...STACK].reverse().map((l) => (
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
