import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../../../core/attempts/store';
import {
  byPrefix,
  confusion,
  daily,
  overall,
  streak,
  weakSpots,
  withWithout,
  type Bucket,
} from '../../../core/stats/aggregate';
import type { Attempt } from '../../../core/types';
import { levelThresholds } from '../../../core/stats/levels';
import { LevelsToolbar, MemoryHistoryCard, MemoryLevelsCard } from '../../../ui/MemoryLevels';
import { bank, rules } from '../data';
import { TASK_SET_MODES, tasksOf, type CasesMode, type TaskSet } from '../exercises';
import { HARD_WINDOW, hardWords } from '../hardWords';
import { startOfDay } from '../../../core/srs';
import { taskHistory, taskLevels } from '../levels';
import { casesPrefs, caseStates } from '../prefs';
import { CASE_LABELS, POS_LABELS, TRIGGER_LABELS } from '../labels';
import { presetFromTag, tagLabel } from '../statsLabels';
import { CASES, POS_LIST, TRIGGER_TYPES } from '../types';
import { AccuracyBars, Card, pct, StatTile } from '../../../ui/stats';
import { t, tp, type PluralMsg } from '../../../core/i18n';

const toMap = (bs: Bucket[]) => new Map(bs.map((b) => [b.key, b]));

const TASK_SETS: { id: TaskSet; title: () => string }[] = [
  { id: 'choice', title: () => t({ ru: 'Выбор из вариантов', pl: 'Wybór z odpowiedzi' }) },
  { id: 'typing', title: () => t({ ru: 'Ввод в предложениях', pl: 'Wpisywanie w zdaniach' }) },
  { id: 'tables', title: () => t({ ru: 'Склонение и местоимения', pl: 'Odmiana i zaimki' }) },
];

const ANSWERS = { ru: ['ответ', 'ответа', 'ответов'], pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'] } satisfies PluralMsg;

export default function CasesStats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [error, setError] = useState(false);

  const load = () =>
    attemptStore
      .all()
      .then((a) => setAttempts(a.filter((x) => x.module === 'cases')))
      .catch(() => setError(true));
  useEffect(() => {
    load();
  }, []);

  if (error) return <p className="text-rose-700">{t({ ru: 'Не удалось прочитать статистику из браузера.', pl: 'Nie udało się odczytać statystyk z przeglądarki.' })}</p>;
  if (!attempts) return <p className="text-slate-500">{t({ ru: 'Загрузка…', pl: 'Ładowanie…' })}</p>;
  if (attempts.length === 0)
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t({ ru: 'Падежи', pl: 'Przypadki' })}</h2>
        <p className="text-slate-600">{t({ ru: 'Пока нет ни одного ответа.', pl: 'Na razie nie ma żadnej odpowiedzi.' })}</p>
        <Link to="/train/cases" className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
          {t({ ru: 'Начать тренировку', pl: 'Zacznij trening' })}
        </Link>
      </div>
    );

  return <StatsView attempts={attempts} onReset={load} />;
}

function StatsView({ attempts, onReset }: { attempts: Attempt[]; onReset: () => void }) {
  const navigate = useNavigate();
  const s = useMemo(() => {
    const all = overall(attempts);
    return {
      all,
      streak: streak(attempts),
      avgMs: attempts.reduce((n, a) => n + a.ms, 0) / attempts.length,
      cases: toMap(byPrefix(attempts, 'case')),
      rules: byPrefix(attempts, 'rule').sort((a, b) => a.accuracy - b.accuracy || b.total - a.total),
      triggers: toMap(byPrefix(attempts, 'trigger')),
      pos: toMap(byPrefix(attempts, 'pos')),
      exc: withWithout(attempts, 'exception'),
      conf: confusion(attempts, 'case'),
      weak: weakSpots(attempts, {
        prefixes: ['rule', 'case', 'trigger', 'gender', 'number', 'pos'],
        plainTags: ['exception', 'alternation'],
        minAttempts: 5,
      }),
      days: daily(attempts).slice(-30),
      hard: hardWords(attempts),
    };
  }, [attempts]);

  // «Уровни памяти» и «Динамика» — по набору заданий (SPEC §11)
  // по умолчанию — набор, в котором занимался последним (иначе ошибки «Впиши форму» не видны сразу)
  const [taskSet, setTaskSet] = useState<TaskSet>(() => {
    const last = attempts.reduce<Attempt | undefined>((a, b) => (!a || b.ts > a.ts ? b : a), undefined);
    return (last && TASK_SETS.find((x) => TASK_SET_MODES[x.id].includes(last.mode as CasesMode))?.id) || 'choice';
  });
  // ошибки за сегодня по всем падежам — если часть их в других наборах, скажем об этом
  const errorsTodayAll = useMemo(() => {
    const today = startOfDay(Date.now());
    return attempts.filter((a) => a.ts >= today && !a.correct).length;
  }, [attempts]);
  const mem = useMemo(() => {
    const prefs = casesPrefs.load();
    const now = Date.now();
    const th = levelThresholds(prefs);
    const tasks = tasksOf(bank, taskSet);
    return {
      th,
      levels: taskLevels(tasks, caseStates(attempts, now, prefs), th),
      history: taskHistory(attempts, tasks, (upto, end) => caseStates(upto, end, prefs), th, now),
    };
  }, [attempts, taskSet]);

  const train = (tag: string) => {
    const preset = presetFromTag(tag);
    if (preset) navigate('/train/cases', { state: { preset } });
  };

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetError, setResetError] = useState(false);
  const reset = async () => {
    try {
      await attemptStore.clear('cases');
      onReset();
    } catch {
      setResetError(true);
    }
  };

  const confMax = Math.max(1, ...Object.values(s.conf).flatMap((r) => Object.values(r)));
  const confTotal = Object.values(s.conf).reduce((n, r) => n + Object.values(r).reduce((x, y) => x + y, 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t({ ru: 'Падежи', pl: 'Przypadki' })}</h2>
        {!confirmReset && (
          <button
            onClick={() => setConfirmReset(true)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 hover:border-rose-400 hover:text-rose-700"
          >
            {t({ ru: 'Очистить статистику падежей', pl: 'Wyczyść statystyki przypadków' })}
          </button>
        )}
      </div>

      {confirmReset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm">
          <span className="text-rose-900">
            {s.all.total === 1
              ? t({ ru: 'Удалить единственный ответ?', pl: 'Usunąć jedyną odpowiedź?' })
              : t({
                  ru: `Удалить все ${s.all.total} ${tp(s.all.total, ANSWERS)}?`,
                  pl: `Usunąć wszystkie ${s.all.total} ${tp(s.all.total, ANSWERS)}?`,
                })}{' '}
            {t({
              ru: 'Статистика и прогресс по падежам обнулятся (другие модули не затронуты), отменить это нельзя.',
              pl: 'Statystyki i postępy w przypadkach zostaną wyzerowane (inne moduły bez zmian). Tego nie da się cofnąć.',
            })}
            {resetError && (
              <b className="block">{t({ ru: 'Не удалось очистить — попробуй ещё раз.', pl: 'Nie udało się wyczyścić — spróbuj jeszcze raz.' })}</b>
            )}
          </span>
          <span className="flex gap-2">
            <button
              onClick={reset}
              className="rounded-lg bg-rose-600 px-4 py-1.5 font-medium text-white hover:bg-rose-700"
            >
              {t({ ru: 'Да, удалить', pl: 'Tak, usuń' })}
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 hover:border-slate-400"
            >
              {t({ ru: 'Отмена', pl: 'Anuluj' })}
            </button>
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={t({ ru: 'Ответов', pl: 'Odpowiedzi' })} value={String(s.all.total)} />
        <StatTile
          label={t({ ru: 'Точность', pl: 'Trafność' })}
          value={pct(s.all.accuracy)}
          hint={`${s.all.correct} ${tp(s.all.correct, { ru: ['верный', 'верных', 'верных'], pl: ['poprawna', 'poprawne', 'poprawnych'] })}`}
        />
        <StatTile
          label={t({ ru: 'Серия', pl: 'Seria' })}
          value={`${s.streak} ${tp(s.streak, { ru: ['дн.', 'дн.', 'дн.'], pl: ['dzień', 'dni', 'dni'] })}`}
          hint={t({ ru: 'дней подряд с занятиями', pl: 'dni nauki z rzędu' })}
        />
        <StatTile label={t({ ru: 'Среднее время', pl: 'Średni czas' })} value={`${(s.avgMs / 1000).toFixed(1)} ${t({ ru: 'с', pl: 's' })}`} />
      </div>

      <LevelsToolbar label={t({ ru: 'Уровни и динамика:', pl: 'Poziomy i postępy:' })}>
        <span className="flex flex-wrap gap-1" role="group">
          {TASK_SETS.map((x) => (
            <button
              key={x.id}
              onClick={() => setTaskSet(x.id)}
              aria-pressed={taskSet === x.id}
              className={`rounded-lg border px-3 py-1.5 ${
                taskSet === x.id
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {x.title()}
            </button>
          ))}
        </span>
      </LevelsToolbar>
      <MemoryLevelsCard
        levels={mem.levels}
        th={mem.th}
        history={mem.history}
        errorsNote={
          errorsTodayAll !== mem.history[mem.history.length - 1]?.counts.error
            ? t({
                ru: `в этом наборе; всего по падежам сегодня — ${errorsTodayAll}`,
                pl: `w tym zestawie; łącznie w przypadkach dziś — ${errorsTodayAll}`,
              })
            : undefined
        }
      />
      <MemoryHistoryCard history={mem.history} th={mem.th} />

      <Card
        title={t({ ru: 'Трудные слова', pl: 'Trudne słowa' })}
        hint={t({
          ru: `Слова, где есть ошибки в последних ${HARD_WINDOW} ответах (все режимы). Старые ошибки не считаются — выученное слово отсюда уходит само.`,
          pl: `Słowa z błędami w ostatnich ${HARD_WINDOW} odpowiedziach (wszystkie tryby). Stare błędy się nie liczą — opanowane słowo samo stąd znika.`,
        })}
      >
        {s.hard.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t({
              ru: 'Сейчас трудных слов нет — в последних ответах на каждое слово ошибок нет.',
              pl: 'Teraz nie ma trudnych słów — w ostatnich odpowiedziach na każde słowo nie ma błędów.',
            })}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {s.hard.slice(0, 10).map((w) => (
                <li key={w.lemma} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                  <b lang="pl">{w.lemma}</b>
                  <span className="tabular-nums text-slate-600">
                    {t({
                      ru: `${w.errors} из последних ${w.recent} неверно`,
                      pl: `${w.errors} z ostatnich ${w.recent} błędnie`,
                    })}
                    <span className="text-slate-400">
                      {' '}
                      · {t({ ru: 'всего', pl: 'łącznie' })} {w.totalErrors}/{w.total}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {s.hard.length > 10 && (
              <p className="text-xs text-slate-500">
                {t({ ru: 'и ещё', pl: 'i jeszcze' })} {s.hard.length - 10}
              </p>
            )}
            <button
              onClick={() => navigate('/train/cases', { state: { preset: { pool: 'hard' } } })}
              className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
            >
              {t({ ru: 'Тренировать трудные слова', pl: 'Ćwicz trudne słowa' })} ({s.hard.length})
            </button>
          </>
        )}
      </Card>

      <Card
        title={t({ ru: 'Слабые места', pl: 'Słabe punkty' })}
        hint={t({
          ru: 'Худшая точность среди категорий, где не меньше 5 ответов',
          pl: 'Najniższa trafność wśród kategorii z co najmniej 5 odpowiedziami',
        })}
      >
        {s.weak.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t({
              ru: 'Пока мало данных — нужно хотя бы 5 ответов в категории.',
              pl: 'Na razie za mało danych — potrzeba co najmniej 5 odpowiedzi w kategorii.',
            })}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {s.weak.map((w) => (
              <li key={w.tag} className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm">
                <span>
                  <span className="font-medium">{tagLabel(w.tag)}</span>
                  <span className="text-slate-500">
                    {' '}
                    · {pct(w.accuracy)} ({w.correct} {t({ ru: 'из', pl: 'z' })} {w.total})
                  </span>
                </span>
                {presetFromTag(w.tag) && (
                  <button
                    onClick={() => train(w.tag)}
                    className="shrink-0 rounded-lg border border-brand-600 px-3 py-1 text-brand-700 hover:bg-brand-50"
                  >
                    {t({ ru: 'Тренировать', pl: 'Ćwicz' })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title={t({ ru: 'По падежам', pl: 'Według przypadków' })}>
          <AccuracyBars rows={CASES.map((c) => ({ key: c, label: CASE_LABELS[c].pl, bucket: s.cases.get(c) }))} />
        </Card>
        <Card
          title={t({ ru: 'По типу триггера', pl: 'Według wyzwalacza' })}
          hint={t({ ru: 'Что требовало падежа', pl: 'Co wymagało przypadku' })}
        >
          <AccuracyBars
            rows={TRIGGER_TYPES.filter((t) => t !== 'none' || s.triggers.has(t)).map((t) => ({
              key: t,
              label: TRIGGER_LABELS[t],
              bucket: s.triggers.get(t),
            }))}
          />
        </Card>
        <Card title={t({ ru: 'Исключения и обычные слова', pl: 'Wyjątki i zwykłe słowa' })}>
          <AccuracyBars
            rows={[
              { key: 'exc', label: t({ ru: 'Исключения', pl: 'Wyjątki' }), bucket: s.exc.with.total ? s.exc.with : undefined },
              { key: 'reg', label: t({ ru: 'Обычные', pl: 'Zwykłe' }), bucket: s.exc.without.total ? s.exc.without : undefined },
            ]}
          />
        </Card>
        <Card title={t({ ru: 'По части речи', pl: 'Według części mowy' })}>
          <AccuracyBars rows={POS_LIST.map((p) => ({ key: p, label: POS_LABELS[p], bucket: s.pos.get(p) }))} />
        </Card>
      </div>

      <Card
        title={t({ ru: 'С чем ты путаешь падежи', pl: 'Z czym mylisz przypadki' })}
        hint={t({
          ru: `Строка — какой падеж был нужен, столбец — какой выбран. Только ошибки (${confTotal}).`,
          pl: `Wiersz — jaki przypadek był potrzebny, kolumna — jaki wybrano. Tylko błędy (${confTotal}).`,
        })}
      >
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th className="p-1 text-left text-xs font-normal text-slate-400">{t({ ru: 'нужен ↓ / выбран →', pl: 'potrzebny ↓ / wybrany →' })}</th>
                {CASES.map((c) => (
                  <th key={c} className="w-12 p-1 text-center font-medium" title={CASE_LABELS[c].pl}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CASES.map((row) => (
                <tr key={row}>
                  <th className="p-1 pr-3 text-left font-medium">{CASE_LABELS[row].pl}</th>
                  {CASES.map((col) => {
                    if (row === col)
                      return (
                        <td key={col} className="p-0.5">
                          <div className="h-10 rounded bg-slate-50" />
                        </td>
                      );
                    const v = s.conf[row]?.[col] ?? 0;
                    // последовательная шкала одного оттенка: чем больше ошибок, тем темнее
                    const alpha = v ? 0.15 + 0.85 * (v / confMax) : 0;
                    return (
                      <td key={col} className="p-0.5">
                        <div
                          title={t({
                            ru: `Нужен ${CASE_LABELS[row].pl}, выбран ${CASE_LABELS[col].pl}: ${v}`,
                            pl: `Potrzebny ${CASE_LABELS[row].pl}, wybrany ${CASE_LABELS[col].pl}: ${v}`,
                          })}
                          className={`flex h-10 items-center justify-center rounded tabular-nums ${
                            v ? 'ring-slate-400 hover:ring-2' : 'bg-slate-50 text-slate-300'
                          } ${alpha > 0.55 ? 'text-white' : 'text-slate-800'}`}
                          style={v ? { backgroundColor: `rgba(220, 20, 60, ${alpha})` } : undefined}
                        >
                          {v || '·'}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={t({ ru: 'По правилам', pl: 'Według reguł' })} hint={t({ ru: 'Сначала худшие', pl: 'Najpierw najsłabsze' })}>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1 font-normal">{t({ ru: 'Правило', pl: 'Reguła' })}</th>
              <th className="py-1 text-right font-normal">{t({ ru: 'Точность', pl: 'Trafność' })}</th>
              <th className="py-1 text-right font-normal">{t({ ru: 'Ответов', pl: 'Odpowiedzi' })}</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {s.rules.map((b) => (
              <tr key={b.key}>
                <td className="py-1.5">{rules.find((r) => r.id === b.key)?.title ?? b.key}</td>
                <td className="py-1.5 text-right tabular-nums">{pct(b.accuracy)}</td>
                <td className="py-1.5 text-right tabular-nums text-slate-500">{b.total}</td>
                <td className="py-1.5 pl-3 text-right">
                  <button onClick={() => train(`rule:${b.key}`)} className="text-brand-700 hover:underline">
                    {t({ ru: 'тренировать', pl: 'ćwicz' })}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card
        title={t({ ru: 'По дням', pl: 'Według dni' })}
        hint={t({
          ru: 'Точность за день; наведи, чтобы увидеть детали (последние 30 дней с занятиями)',
          pl: 'Trafność danego dnia; najedź, aby zobaczyć szczegóły (ostatnie 30 dni nauki)',
        })}
      >
        <div className="flex h-32 items-end gap-1 border-b border-slate-200">
          {s.days.map((d) => (
            <div
              key={d.key}
              title={`${d.key}: ${pct(d.accuracy)} (${d.correct} ${t({ ru: 'из', pl: 'z' })} ${d.total})`}
              className="group flex h-full max-w-10 flex-1 flex-col justify-end"
            >
              <div
                className="rounded-t bg-brand-600 group-hover:bg-brand-800"
                style={{ height: `${Math.max(d.accuracy * 100, 2)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-xs text-slate-400">
          <span>{s.days[0]?.key}</span>
          <span>{s.days.length > 1 ? s.days[s.days.length - 1].key : ''}</span>
        </div>
      </Card>
    </div>
  );
}
