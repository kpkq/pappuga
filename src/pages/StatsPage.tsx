import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../core/attempts/store';
import {
  byPrefix,
  confusion,
  daily,
  overall,
  streak,
  weakSpots,
  withWithout,
  type Bucket,
} from '../core/stats/aggregate';
import type { Attempt } from '../core/types';
import { rules } from '../modules/cases/data';
import { CASE_LABELS, POS_LABELS, TRIGGER_LABELS } from '../modules/cases/labels';
import { presetFromTag, tagLabel } from '../modules/cases/statsLabels';
import { CASES, POS_LIST, TRIGGER_TYPES } from '../modules/cases/types';
import { AccuracyBars, Card, pct, StatTile } from '../ui/stats';

const toMap = (bs: Bucket[]) => new Map(bs.map((b) => [b.key, b]));

export default function StatsPage() {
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

  if (error) return <p className="text-rose-700">Не удалось прочитать статистику из браузера.</p>;
  if (!attempts) return <p className="text-slate-500">Загрузка…</p>;
  if (attempts.length === 0)
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Статистика</h1>
        <p className="text-slate-600">Пока нет ни одного ответа.</p>
        <Link to="/train" className="inline-block rounded-lg bg-red-600 px-5 py-2.5 font-medium text-white hover:bg-red-700">
          Начать тренировку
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
    };
  }, [attempts]);

  const train = (tag: string) => {
    const preset = presetFromTag(tag);
    if (preset) navigate('/train', { state: { preset } });
  };

  const reset = async () => {
    if (!window.confirm('Удалить всю статистику ответов? Это действие нельзя отменить.')) return;
    await attemptStore.clear();
    onReset();
  };

  const confMax = Math.max(1, ...Object.values(s.conf).flatMap((r) => Object.values(r)));
  const confTotal = Object.values(s.conf).reduce((n, r) => n + Object.values(r).reduce((x, y) => x + y, 0), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Статистика</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Ответов" value={String(s.all.total)} />
        <StatTile label="Точность" value={pct(s.all.accuracy)} hint={`${s.all.correct} верных`} />
        <StatTile label="Серия" value={`${s.streak} дн.`} hint="дней подряд с занятиями" />
        <StatTile label="Среднее время" value={`${(s.avgMs / 1000).toFixed(1)} с`} />
      </div>

      <Card title="Слабые места" hint="Худшая точность среди категорий, где не меньше 5 ответов">
        {s.weak.length === 0 ? (
          <p className="text-sm text-slate-500">Пока мало данных — нужно хотя бы 5 ответов в категории.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {s.weak.map((w) => (
              <li key={w.tag} className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm">
                <span>
                  <span className="font-medium">{tagLabel(w.tag)}</span>
                  <span className="text-slate-500">
                    {' '}
                    · {pct(w.accuracy)} ({w.correct} из {w.total})
                  </span>
                </span>
                {presetFromTag(w.tag) && (
                  <button
                    onClick={() => train(w.tag)}
                    className="shrink-0 rounded-lg border border-red-600 px-3 py-1 text-red-700 hover:bg-red-50"
                  >
                    Тренировать
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="По падежам">
          <AccuracyBars rows={CASES.map((c) => ({ key: c, label: CASE_LABELS[c].pl, bucket: s.cases.get(c) }))} />
        </Card>
        <Card title="По типу триггера" hint="Что требовало падежа">
          <AccuracyBars
            rows={TRIGGER_TYPES.filter((t) => t !== 'none' || s.triggers.has(t)).map((t) => ({
              key: t,
              label: TRIGGER_LABELS[t],
              bucket: s.triggers.get(t),
            }))}
          />
        </Card>
        <Card title="Исключения и обычные слова">
          <AccuracyBars
            rows={[
              { key: 'exc', label: 'Исключения', bucket: s.exc.with.total ? s.exc.with : undefined },
              { key: 'reg', label: 'Обычные', bucket: s.exc.without.total ? s.exc.without : undefined },
            ]}
          />
        </Card>
        <Card title="По части речи">
          <AccuracyBars rows={POS_LIST.map((p) => ({ key: p, label: POS_LABELS[p], bucket: s.pos.get(p) }))} />
        </Card>
      </div>

      <Card
        title="С чем ты путаешь падежи"
        hint={`Строка — какой падеж был нужен, столбец — какой выбран. Только ошибки (${confTotal}).`}
      >
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th className="p-1 text-left text-xs font-normal text-slate-400">нужен ↓ / выбран →</th>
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
                          title={`Нужен ${CASE_LABELS[row].pl}, выбран ${CASE_LABELS[col].pl}: ${v}`}
                          className={`flex h-10 items-center justify-center rounded tabular-nums ${
                            v ? 'ring-slate-400 hover:ring-2' : 'bg-slate-50 text-slate-300'
                          } ${alpha > 0.55 ? 'text-white' : 'text-slate-800'}`}
                          style={v ? { backgroundColor: `rgba(190, 18, 60, ${alpha})` } : undefined}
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

      <Card title="По правилам" hint="Сначала худшие">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1 font-normal">Правило</th>
              <th className="py-1 text-right font-normal">Точность</th>
              <th className="py-1 text-right font-normal">Ответов</th>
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
                  <button onClick={() => train(`rule:${b.key}`)} className="text-red-700 hover:underline">
                    тренировать
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="По дням" hint="Точность за день; наведи, чтобы увидеть детали (последние 30 дней с занятиями)">
        <div className="flex h-32 items-end gap-1 border-b border-slate-200">
          {s.days.map((d) => (
            <div
              key={d.key}
              title={`${d.key}: ${pct(d.accuracy)} (${d.correct} из ${d.total})`}
              className="group flex h-full max-w-10 flex-1 flex-col justify-end"
            >
              <div
                className="rounded-t bg-sky-600 group-hover:bg-sky-800"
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

      <div className="pt-2 text-right">
        <button onClick={reset} className="text-sm text-slate-400 hover:text-rose-700">
          Сбросить статистику
        </button>
      </div>
    </div>
  );
}
