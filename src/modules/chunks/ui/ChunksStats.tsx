import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../../../core/attempts/store';
import { byPrefix, overall, streak, withWithout, type Bucket } from '../../../core/stats/aggregate';
import type { Attempt } from '../../../core/types';
import { activityByDay } from '../../../core/stats/activity';
import { levelThresholds } from '../../../core/stats/levels';
import { ActivityCard } from '../../../ui/ActivityCard';
import { HardWordsCard } from '../../../ui/HardWordsCard';
import { chunkWords } from '../hardWords';
import { LevelsToolbar, MemoryHistoryCard, MemoryLevelsCard } from '../../../ui/MemoryLevels';
import { AccuracyBars, Card, pct, StatTile } from '../../../ui/stats';
import { rulesById } from '../../cases/data';
import { chunks, chunksById, topicGrid } from '../data';
import { titleInGroup } from '../groups';
import { MODE_INFO } from '../exercises';
import { useKnownMarks } from '../knownMarks';
import { ERROR_KIND_LABELS, TYPE_LABELS } from '../labels';
import { chunkSrs } from '../prefs';
import { chunkStates, LADDER } from '../progress';
import {
  errorKindCounts,
  memoryHistory,
  memoryLevels,
  myVariants,
  problemChunks,
  selfAcceptedShare,
} from '../stats';
import { CHUNK_TYPES, LEVELS, type Chunk, type ChunkErrorKind } from '../types';
import type { ChunkPreset } from './ChunksTrain';
import { t, tp } from '../../../core/i18n';

const toMap = (bs: Bucket[]) => new Map(bs.map((b) => [b.key, b]));

/** Что показывают «Уровни памяти» и «Динамика»: все фразы, группа тем или тема (SPEC §12.6). */
function scopeChunks(scope: string): Chunk[] {
  if (!scope) return chunks;
  if (scope.startsWith('group:')) {
    const e = topicGrid.find((x) => x.kind === 'group' && x.group.id === scope.slice('group:'.length));
    const ids = new Set(e?.kind === 'group' ? e.topics.map((x) => x.id) : []);
    return chunks.filter((c) => ids.has(c.topic));
  }
  return chunks.filter((c) => c.topic === scope);
}

function ScopeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-800"
    >
      <option value="">{t({ ru: 'Все темы', pl: 'Wszystkie tematy' })}</option>
      {topicGrid.map((e) =>
        e.kind === 'topic' ? (
          <option key={e.topic.id} value={e.topic.id}>
            {e.topic.title}
          </option>
        ) : (
          <optgroup key={e.group.id} label={e.group.title}>
            <option value={`group:${e.group.id}`}>
              {e.group.title} — {t({ ru: 'все подтемы', pl: 'wszystkie podtematy' })}
            </option>
            {e.topics.map((x) => (
              <option key={x.id} value={x.id}>
                {titleInGroup(x, e.group)}
              </option>
            ))}
          </optgroup>
        ),
      )}
    </select>
  );
}

/** 1 ответ, 3 ответа, 5 ответов. */
function answers(n: number): string {
  return `${n} ${tp(n, { ru: ['ответ', 'ответа', 'ответов'], pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'] })}`;
}

/** Вкладка «Чанки» на странице статистики (SPEC §12.6). */
export default function ChunksStats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [error, setError] = useState(false);

  const load = () =>
    attemptStore
      .all()
      .then((a) => setAttempts(a.filter((x) => x.module === 'chunks')))
      .catch(() => setError(true));
  useEffect(() => {
    load();
  }, []);

  if (error) return <p className="text-rose-700">{t({ ru: 'Не удалось прочитать статистику из браузера.', pl: 'Nie udało się odczytać statystyk z przeglądarki.' })}</p>;
  if (!attempts) return <p className="text-slate-500">{t({ ru: 'Загрузка…', pl: 'Ładowanie…' })}</p>;
  if (attempts.length === 0)
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t({ ru: 'Чанки', pl: 'Zwroty' })}</h2>
        <p className="text-slate-600">{t({ ru: 'Пока нет ни одного ответа по чанкам.', pl: 'Na razie nie ma żadnej odpowiedzi ze zwrotów.' })}</p>
        <Link
          to="/train/chunks"
          className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
        >
          {t({ ru: 'Начать тренировку', pl: 'Zacznij trening' })}
        </Link>
      </div>
    );
  return <StatsView attempts={attempts} onReset={load} />;
}

function StatsView({ attempts, onReset }: { attempts: Attempt[]; onReset: () => void }) {
  const navigate = useNavigate();
  const { known } = useKnownMarks();

  const s = useMemo(() => {
    const srs = chunkSrs();
    const now = Date.now();
    const states = chunkStates(attempts, now, srs, chunks);
    return {
      srs,
      now,
      states,
      all: overall(attempts),
      streak: streak(attempts),
      manual: selfAcceptedShare(attempts),
      words: chunkWords(attempts),
      activity: activityByDay(attempts),
      problems: problemChunks(attempts, { known }),
      kinds: errorKindCounts(attempts),
      variants: myVariants(attempts),
      modes: toMap(byPrefix(attempts, 'mode')),
      types: toMap(byPrefix(attempts, 'chunk-type')),
      levels: toMap(byPrefix(attempts, 'level')),
      trap: withWithout(attempts, 'l1-trap'),
      rules: byPrefix(attempts, 'rel-rule').sort((a, b) => a.accuracy - b.accuracy || b.total - a.total),
    };
  }, [attempts, known]);

  // «Уровни памяти» и «Динамика» — по выбранной теме
  const [scope, setScope] = useState('');
  const mem = useMemo(() => {
    const list = scopeChunks(scope);
    const th = levelThresholds(s.srs);
    return {
      th,
      levels: memoryLevels(list.map((c) => c.id), s.states, th, known),
      history: memoryHistory(attempts, list, s.srs, s.now),
    };
  }, [scope, s, attempts, known]);

  const train = (state: ChunkPreset) => navigate('/train/chunks', { state });

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetError, setResetError] = useState(false);
  const reset = async () => {
    try {
      await attemptStore.clear('chunks');
      onReset();
    } catch {
      setResetError(true);
    }
  };

  const kindMax = Math.max(1, ...s.kinds.map((k) => k.count));
  const kindTotal = s.kinds.reduce((n, k) => n + k.count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t({ ru: 'Чанки', pl: 'Zwroty' })}</h2>
        {!confirmReset && (
          <button
            onClick={() => setConfirmReset(true)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 hover:border-rose-400 hover:text-rose-700"
          >
            {t({ ru: 'Очистить статистику чанков', pl: 'Wyczyść statystyki zwrotów' })}
          </button>
        )}
      </div>

      {confirmReset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm">
          <span className="text-rose-900">
            {t({
              ru: `Удалить ${answers(s.all.total)} по чанкам? Статистика и прогресс по чанкам обнулятся (падежи и отметки «Уже знаю» не затронуты), отменить это нельзя.`,
              pl: `Usunąć ${answers(s.all.total)} ze zwrotów? Statystyki i postępy zwrotów zostaną wyzerowane (przypadki i oznaczenia „Już znam” bez zmian). Tego nie da się cofnąć.`,
            })}
            {resetError && (
              <b className="block">{t({ ru: 'Не удалось очистить — попробуй ещё раз.', pl: 'Nie udało się wyczyścić — spróbuj jeszcze raz.' })}</b>
            )}
          </span>
          <span className="flex gap-2">
            <button onClick={reset} className="rounded-lg bg-rose-600 px-4 py-1.5 font-medium text-white hover:bg-rose-700">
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
          hint={`${s.all.correct} ${t({ ru: 'верно', pl: 'poprawnie' })}`}
        />
        <StatTile
          label={t({ ru: 'Серия', pl: 'Seria' })}
          value={`${s.streak} ${tp(s.streak, { ru: ['дн.', 'дн.', 'дн.'], pl: ['dzień', 'dni', 'dni'] })}`}
          hint={t({ ru: 'дней подряд с чанками', pl: 'dni ze zwrotami z rzędu' })}
        />
        <StatTile label={t({ ru: 'Засчитано вручную', pl: 'Zaliczone ręcznie' })} value={pct(s.manual.share)} hint={answers(s.manual.count)} />
      </div>

      <ActivityCard days={s.activity} />

      <LevelsToolbar label={t({ ru: 'Уровни и динамика:', pl: 'Poziomy i postępy:' })}>
        <ScopeSelect value={scope} onChange={setScope} />
      </LevelsToolbar>
      <MemoryLevelsCard
        levels={mem.levels}
        th={mem.th}
        knownMarks
        history={mem.history}
        items={{
          render: (id) => {
            const c = chunksById.get(id);
            return (
              <>
                <b lang="pl">{c?.pl ?? id}</b>
                {c && <span className="text-slate-500"> — {c.ru}</span>}
                {known.has(id) && (
                  <span className="text-xs text-slate-400"> · {t({ ru: '«Уже знаю»', pl: '„Już znam”' })}</span>
                )}
              </>
            );
          },
          trainable: (id) => !known.has(id),
          onTrain: (ids) => train({ ids }),
        }}
      />
      <MemoryHistoryCard history={mem.history} th={mem.th} knownMarks />

      <HardWordsCard
        // отмеченные «Уже знаю» в подход не попадают — и здесь не показываем
        progress={{ ...s.words, hard: s.words.hard.filter((w) => !known.has(w.key)) }}
        title={t({ ru: 'Трудные фразы', pl: 'Trudne zwroty' })}
        noun={{ ru: 'фраз', pl: 'zwrotów' }}
        label={(id) => {
          const c = chunksById.get(id);
          return (
            <>
              <b lang="pl">{c?.pl ?? id}</b>
              {c && <span className="text-slate-500"> — {c.ru}</span>}
            </>
          );
        }}
        onTrain={() => train({ preset: { pool: 'hard', topics: [], types: [], levels: [] } })}
      />

      <Card
        title={t({ ru: 'Проблемные фразы', pl: 'Problematyczne zwroty' })}
        hint={t({
          ru: 'Больше всего ошибок (не меньше 3 ответов). Отмеченные «Уже знаю» не показываются.',
          pl: 'Najwięcej błędów (co najmniej 3 odpowiedzi). Oznaczone „Już znam” nie są pokazywane.',
        })}
      >
        {s.problems.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t({
              ru: 'Пока нет — нужно хотя бы 3 ответа по фразе и хотя бы одна ошибка.',
              pl: 'Na razie brak — potrzeba co najmniej 3 odpowiedzi do zwrotu i choć jednego błędu.',
            })}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {s.problems.map((p) => {
                const c = chunksById.get(p.chunkId);
                return (
                  <li key={p.chunkId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                    <span>
                      <b lang="pl">{c?.pl ?? p.chunkId}</b>
                      {c && <span className="text-slate-500"> — {c.ru}</span>}
                      {p.lastWrong && (
                        <span className="block text-xs text-slate-500">
                          {t({ ru: 'последний неверный ответ', pl: 'ostatnia błędna odpowiedź' })}:{' '}
                          <s className="text-rose-600" lang="pl">
                            {p.lastWrong}
                          </s>
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums text-slate-600">
                      {t({ ru: `${p.errors} из ${p.total} неверно`, pl: `${p.errors} z ${p.total} błędnie` })} · {pct(p.accuracy)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <button
              onClick={() => train({ ids: s.problems.map((p) => p.chunkId) })}
              className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
            >
              {t({ ru: 'Тренировать эти', pl: 'Ćwicz te' })} ({s.problems.length})
            </button>
          </>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card
          title={t({ ru: 'Типы ошибок', pl: 'Typy błędów' })}
          hint={t({
            ru: `Что именно не так (${kindTotal}). Засчитанные вручную тоже здесь — видно опечатки.`,
            pl: `Co dokładnie jest nie tak (${kindTotal}). Zaliczone ręcznie też są tutaj — widać literówki.`,
          })}
        >
          {s.kinds.length === 0 ? (
            <p className="text-sm text-slate-500">{t({ ru: 'Ошибок пока не было.', pl: 'Na razie nie było błędów.' })}</p>
          ) : (
            <div className="space-y-1.5">
              {s.kinds.map((k) => (
                <div key={k.kind} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
                  <span className="truncate text-slate-700">{ERROR_KIND_LABELS[k.kind as ChunkErrorKind] ?? k.kind}</span>
                  <div className="h-3 rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${(k.count / kindMax) * 100}%` }} />
                  </div>
                  <span className="text-right tabular-nums text-slate-600">{k.count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title={t({ ru: 'По ступеням', pl: 'Według poziomów' })}>
          <AccuracyBars rows={LADDER.map((m) => ({ key: m, label: MODE_INFO[m].title, bucket: s.modes.get(m) }))} />
        </Card>
        <Card title={t({ ru: 'По типу фразы', pl: 'Według typu zwrotu' })}>
          <AccuracyBars rows={CHUNK_TYPES.map((t) => ({ key: t, label: TYPE_LABELS[t], bucket: s.types.get(t) }))} />
        </Card>
        <Card title={t({ ru: 'По уровню', pl: 'Według poziomu CEFR' })}>
          <AccuracyBars
            rows={LEVELS.filter((l) => chunks.some((c) => c.level === l)).map((l) => ({
              key: l,
              label: l,
              bucket: s.levels.get(l),
            }))}
          />
        </Card>
        <Card
          title={t({ ru: 'Ловушки русского', pl: 'Pułapki z rosyjskiego' })}
          hint={t({ ru: 'Фразы, где по-польски не так, как по-русски', pl: 'Zwroty, w których po polsku jest inaczej niż po rosyjsku' })}
        >
          <AccuracyBars
            rows={[
              { key: 'trap', label: t({ ru: 'С ловушкой', pl: 'Z pułapką' }), bucket: s.trap.with.total ? s.trap.with : undefined },
              { key: 'plain', label: t({ ru: 'Остальные', pl: 'Pozostałe' }), bucket: s.trap.without.total ? s.trap.without : undefined },
            ]}
          />
        </Card>
        {s.rules.length > 0 && (
          <Card
            title={t({ ru: 'Связанные правила падежей', pl: 'Powiązane reguły przypadków' })}
            hint={t({
              ru: 'Точность во фразах, которые иллюстрируют правило; сначала худшие',
              pl: 'Trafność w zwrotach ilustrujących regułę; najpierw najsłabsze',
            })}
          >
            <AccuracyBars
              rows={s.rules.map((b) => ({ key: b.key, label: rulesById.get(b.key)?.title ?? b.key, bucket: b }))}
            />
          </Card>
        )}
      </div>

      <Card
        title={t({ ru: 'Мои варианты', pl: 'Moje warianty' })}
        hint={t({
          ru: 'Ответы, которые ты засчитал вручную. Если вариант верный — его стоит добавить в accept этой фразы в JSON.',
          pl: 'Odpowiedzi zaliczone ręcznie. Jeśli wariant jest poprawny — warto dodać go do accept tego zwrotu w JSON.',
        })}
      >
        {s.variants.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t({ ru: 'Пока нет — появятся после «Я прав — засчитать».', pl: 'Na razie brak — pojawią się po „Mam rację — zalicz”.' })}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1 font-normal">{t({ ru: 'Фраза', pl: 'Zwrot' })}</th>
                <th className="py-1 font-normal">{t({ ru: 'Эталон', pl: 'Wzorzec' })}</th>
                <th className="py-1 font-normal">{t({ ru: 'Ты написал', pl: 'Twoja odpowiedź' })}</th>
                <th className="py-1 text-right font-normal">{t({ ru: 'Раз', pl: 'Razy' })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {s.variants.map((v) => (
                <tr key={`${v.chunkId}|${v.given}`}>
                  <td className="py-1.5 pr-3">
                    <span className="text-xs text-slate-400">{v.chunkId}</span>{' '}
                    <span className="text-slate-600">{chunksById.get(v.chunkId)?.ru}</span>
                  </td>
                  <td className="py-1.5 pr-3" lang="pl">
                    {v.expected}
                  </td>
                  <td className="py-1.5 pr-3 font-medium" lang="pl">
                    {v.given}
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-slate-500">{v.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
