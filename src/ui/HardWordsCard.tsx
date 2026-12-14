import type { ReactNode } from 'react';
import { HARD_EXIT_DAYS, HARD_WINDOW, RECOVERED_DAYS, RECOVERED_SLOTS, type WordProgress } from '../core/hardWords';
import { t } from '../core/i18n';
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

/**
 * Плашка над выбором группы (SPEC §8). Все трудные слова в выбранных режимах сегодня уже засчитаны —
 * группа остаётся доступной, но это второй круг. Если не засчитанные ждут в невыбранных режимах —
 * подсказка, какие включить (режимы группа не меняет, как и остальные группы).
 */
export function HardDoneNote({
  total,
  left,
  elsewhere = [],
  noun = { ru: 'трудные слова', pl: 'trudne słowa' },
  nounGen = { ru: 'трудных слов', pl: 'trudnych słów' },
}: {
  total: number;
  left: number;
  /** Невыбранные режимы с не засчитанными сегодня трудными словами: название и число слов */
  elsewhere?: { title: string; words: number }[];
  noun?: { ru: string; pl: string };
  /** Родительный падеж: «трудных слов нет» */
  nounGen?: { ru: string; pl: string };
}) {
  if (left || (!total && !elsewhere.length)) return null;
  const where = elsewhere.map((e) => `«${e.title}» (${e.words})`).join(', ');
  const more = elsewhere.length
    ? t({
        ru: ` Ещё не засчитанные ждут в других режимах: ${where} — включи их в настройках подхода.`,
        pl: ` Niezaliczone czekają w innych trybach: ${where} — włącz je w ustawieniach serii.`,
      })
    : '';
  if (!total)
    return (
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        {t({ ru: `В выбранных режимах ${nounGen.ru} нет.`, pl: `W wybranych trybach nie ma ${nounGen.pl}.` })}
        {more}
      </p>
    );
  return (
    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      ✓{' '}
      {t({
        ru: `Ты сегодня прорешал все ${noun.ru} в выбранных режимах (${total}) — день им засчитан. Можно решать дальше, но это уже второй круг: к выходу из трудных он не приближает, следующий день засчитается завтра.`,
        pl: `Dziś przerobiłeś wszystkie ${noun.pl} w wybranych trybach (${total}) — dzień zaliczony. Możesz ćwiczyć dalej, ale to już druga runda: nie przybliża wyjścia z trudnych, kolejny dzień zaliczy się jutro.`,
      })}
      {more}
    </p>
  );
}
