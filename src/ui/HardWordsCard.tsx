import type { ReactNode } from 'react';
import { HARD_EXIT_DAYS, HARD_WINDOW, RECOVERED_DAYS, RECOVERED_SLOTS, type WordProgress } from '../core/hardWords';
import { t, tp } from '../core/i18n';
import { Card } from './stats';

const TOP = 10;

/**
 * «Трудные слова» / «Трудные фразы» в статистике (SPEC §8): топ по порядку подбора, сколько дней
 * уже засчитано, кнопка тренировки. Правило общее — src/core/hardWords.ts.
 */
export function HardWordsCard({
  progress,
  label,
  title,
  noun,
  onTrain,
}: {
  progress: WordProgress;
  /** Как показать слово по ключу */
  label: (key: string) => ReactNode;
  title: string;
  /** «слова» / «фразы» — для подсказок */
  noun: { ru: string; pl: string };
  onTrain: () => void;
}) {
  const { hard, recovered } = progress;
  return (
    <Card
      title={title}
      hint={t({
        ru: `Где ты ошибался. Уходят отсюда, когда после последней ошибки ответишь верно в ${HARD_EXIT_DAYS} разных дня (новая ошибка — отсчёт заново); засчитанные сегодня в подходе идут в конце. Порядок — по ошибкам в последних ${HARD_WINDOW} ответах.`,
        pl: `Tu, gdzie się mylisz. Znikają, gdy po ostatnim błędzie odpowiesz poprawnie w ${HARD_EXIT_DAYS} różne dni (nowy błąd — od nowa); zaliczone dziś idą w sesji na końcu. Kolejność — według błędów w ostatnich ${HARD_WINDOW} odpowiedziach.`,
      })}
    >
      {hard.length === 0 ? (
        <p className="text-sm text-slate-500">
          {t({
            ru: `Сейчас трудных ${noun.ru} нет.`,
            pl: `Teraz nie ma trudnych ${noun.pl}.`,
          })}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {hard.slice(0, TOP).map((w) => (
              <li key={w.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                <span>{label(w.key)}</span>
                <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums text-slate-600">
                  <span
                    className={
                      w.doneToday ? 'rounded bg-emerald-50 px-1.5 text-emerald-800' : 'rounded bg-slate-100 px-1.5'
                    }
                    title={
                      w.doneToday
                        ? t({ ru: 'сегодня уже засчитано — до завтра в конце очереди', pl: 'dziś już zaliczone — do jutra na końcu kolejki' })
                        : undefined
                    }
                  >
                    {t({ ru: 'дней', pl: 'dni' })} {w.cleanDays}/{HARD_EXIT_DAYS}
                    {w.doneToday && ' ✓'}
                  </span>
                  <span>
                    {t({
                      ru: `${w.errors} из последних ${w.recent} неверно`,
                      pl: `${w.errors} z ostatnich ${w.recent} błędnie`,
                    })}
                  </span>
                  <span className="text-slate-400">
                    · {t({ ru: 'всего', pl: 'łącznie' })} {w.totalErrors}/{w.total}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {hard.length > TOP && (
            <p className="text-xs text-slate-500">
              {t({ ru: 'и ещё', pl: 'i jeszcze' })} {hard.length - TOP}
            </p>
          )}
          <button
            onClick={onTrain}
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Тренировать', pl: 'Ćwicz' })} ({hard.length})
          </button>
        </>
      )}
      {recovered.size > 0 && (
        <p className="text-xs text-slate-500">
          {t({
            ru: `Недавно вышли из трудных: ${recovered.size}. ${RECOVERED_DAYS} дней после выхода «Умная» даёт им до ${RECOVERED_SLOTS} мест в подходе.`,
            pl: `Niedawno wyszły z trudnych: ${recovered.size}. Przez ${RECOVERED_DAYS} dni po wyjściu „Inteligentna” daje im do ${RECOVERED_SLOTS} miejsc w sesji.`,
          })}
        </p>
      )}
    </Card>
  );
}

const WORD_FORMS = { ru: ['слово', 'слова', 'слов'], pl: ['słowo', 'słowa', 'słów'] } as const;

/** Подпись кнопки группы «Трудные слова»: «12 слов · 165 заданий» (слов и заданий с ними под фильтры). */
export function wordsAndTasks(
  words: number,
  tasks: number,
  forms: { ru: readonly [string, string, string]; pl: readonly [string, string, string] } = WORD_FORMS,
): string {
  const task = tp(tasks, { ru: ['задание', 'задания', 'заданий'], pl: ['zadanie', 'zadania', 'zadań'] });
  return `${words} ${tp(words, forms as Parameters<typeof tp>[1])} · ${tasks} ${task}`;
}
