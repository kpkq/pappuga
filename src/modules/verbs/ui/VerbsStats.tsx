import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { attemptStore } from '../../../core/attempts/store';
import { byPrefix, overall, streak, withWithout, type Bucket } from '../../../core/stats/aggregate';
import { activityByDay } from '../../../core/stats/activity';
import { levelThresholds } from '../../../core/stats/levels';
import { INTERVAL_DAYS } from '../../../core/srs';
import { isTypoAccepted } from '../../../core/typo';
import type { Attempt } from '../../../core/types';
import { t, tp } from '../../../core/i18n';
import { ActivityCard } from '../../../ui/ActivityCard';
import { HardWordsCard } from '../../../ui/HardWordsCard';
import { verbWords } from '../hardWords';
import { LevelsToolbar, MemoryHistoryCard, MemoryLevelsCard } from '../../../ui/MemoryLevels';
import { AccuracyBars, Card, pct, StatTile } from '../../../ui/stats';
import { verbs, verbsByLemma } from '../data';
import { cellForms, copulaOf, KINDS, MODE_ORDER, sentenceOf, verbStates, type AnyCell, type VerbMode } from '../exercises';
import { ASPECT_FULL, cellLabel, COPULA_RULE_INFO, KIND_LABELS, MODE_INFO } from '../labels';
import { COPULA_RULES } from '../types';
import { confusions, modeItems, numberGender, problemForms, verbHistory, verbLevels, type VerbItem } from '../stats';

const toMap = (bs: Bucket[]) => new Map(bs.map((b) => [b.key, b]));

/** 1 ответ, 3 ответа, 5 ответов. */
const answers = (n: number) => `${n} ${tp(n, { ru: ['ответ', 'ответа', 'ответов'], pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'] })}`;

/** Подписи числа и рода (ключ — `sg:f`, у повелительного без рода — `sg`). */
const NUMBER_GENDER: [string, () => string][] = [
  ['sg', () => t({ ru: 'ед. ч. (повелит.)', pl: 'lp. (rozkaz.)' })],
  ['sg:m', () => t({ ru: 'ед. ч. · м.', pl: 'lp. · m.' })],
  ['sg:f', () => t({ ru: 'ед. ч. · ж.', pl: 'lp. · ż.' })],
  ['sg:n', () => t({ ru: 'ед. ч. · ср.', pl: 'lp. · n.' })],
  ['pl', () => t({ ru: 'мн. ч. (повелит.)', pl: 'lm. (rozkaz.)' })],
  ['pl:m-pers', () => t({ ru: 'мн. ч. · м.-личн.', pl: 'lm. · mos.' })],
  ['pl:other', () => t({ ru: 'мн. ч. · прочие', pl: 'lm. · nmos.' })],
];

/** Форма задания одной строкой: «zrobić · повелит. · wy → zróbcie» или текст предложения. */
function FormLine({ lemma, cell, sentence, copula }: { lemma: string; cell: string; sentence?: string; copula?: string }) {
  const c = copulaOf(copula);
  if (c)
    return (
      <>
        <span lang="pl">{c.text.replace('{0}', `[${c.answer}]`)}</span>
        <span className="text-slate-500"> · {COPULA_RULE_INFO[c.rule].title}</span>
      </>
    );
  const verb = verbsByLemma.get(lemma);
  const s = sentenceOf(sentence);
  const right = verb ? cellForms(verb, cell as AnyCell).join(' / ') : '';
  if (s)
    return (
      <>
        <span lang="pl">{s.text.replace('{0}', `[${right}]`)}</span>
        <span className="text-slate-500"> · {cellLabel(cell, verb?.aspect)}</span>
      </>
    );
  return (
    <>
      <span lang="pl">{lemma}</span>
      <span className="text-slate-500"> · {cellLabel(cell, verb?.aspect)} → </span>
      <b lang="pl">{right}</b>
    </>
  );
}

/** Вкладка «Глаголы» на странице статистики (SPEC §16.4, этап 24). */
export default function VerbsStats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [error, setError] = useState(false);

  const load = () =>
    attemptStore
      .all()
      .then((a) => setAttempts(a.filter((x) => x.module === 'verbs')))
      .catch(() => setError(true));
  useEffect(() => {
    load();
  }, []);

  if (error)
    return <p className="text-rose-700">{t({ ru: 'Не удалось прочитать статистику из браузера.', pl: 'Nie udało się odczytać statystyk z przeglądarki.' })}</p>;
  if (!attempts) return <p className="text-slate-500">{t({ ru: 'Загрузка…', pl: 'Ładowanie…' })}</p>;
  if (attempts.length === 0)
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t({ ru: 'Глаголы', pl: 'Czasowniki' })}</h2>
        <p className="text-slate-600">{t({ ru: 'Пока нет ни одного ответа по глаголам.', pl: 'Na razie nie ma żadnej odpowiedzi z czasowników.' })}</p>
        <Link to="/train/verbs" className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
          {t({ ru: 'Начать тренировку', pl: 'Zacznij trening' })}
        </Link>
      </div>
    );
  return <StatsView attempts={attempts} onReset={load} />;
}

function StatsView({ attempts, onReset }: { attempts: Attempt[]; onReset: () => void }) {
  const navigate = useNavigate();
  const s = useMemo(() => {
    const hard = withWithout(attempts, 'hard');
    return {
      all: overall(attempts),
      streak: streak(attempts),
      typos: attempts.filter(isTypoAccepted).length,
      activity: activityByDay(attempts),
      problems: problemForms(attempts),
      confusions: confusions(attempts),
      modes: toMap(byPrefix(attempts, 'mode')),
      rules: toMap(byPrefix(attempts.filter((a) => a.mode === 'copula'), 'rule')),
      kinds: toMap(byPrefix(attempts, 'kind')),
      persons: toMap(byPrefix(attempts, 'person')),
      aspects: toMap(byPrefix(attempts, 'aspect')),
      numGender: toMap(
        [...new Set(attempts.map(numberGender).filter((x): x is string => !!x))].map((k) => ({
          ...overall(attempts.filter((a) => numberGender(a) === k)),
          key: k,
        })),
      ),
      hard,
      words: verbWords(attempts),
    };
  }, [attempts]);

  // «Уровни памяти» и «Динамика» — по режиму; по умолчанию — режим последнего ответа
  const [mode, setMode] = useState<VerbMode>(() => {
    const last = attempts.reduce<Attempt | undefined>((a, b) => (!a || b.ts > a.ts ? b : a), undefined);
    return MODE_ORDER.find((m) => m === last?.mode) ?? 'sentence';
  });
  const mem = useMemo(() => {
    const now = Date.now();
    // интервалы — общие умолчания (свои настройки у глаголов — позже, SPEC §16.2)
    const th = levelThresholds({ intervals: INTERVAL_DAYS });
    const items = modeItems(verbs, mode);
    return {
      th,
      byKey: new Map<string, VerbItem>(items.map((x) => [x.key, x])),
      levels: verbLevels(items, verbStates(attempts, now), th),
      history: verbHistory(attempts, items, th, now),
    };
  }, [attempts, mode]);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetError, setResetError] = useState(false);
  const reset = async () => {
    try {
      await attemptStore.clear('verbs');
      onReset();
    } catch {
      setResetError(true);
    }
  };

  const confMax = Math.max(1, ...s.confusions.map((c) => c.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t({ ru: 'Глаголы', pl: 'Czasowniki' })}</h2>
        {!confirmReset && (
          <button
            onClick={() => setConfirmReset(true)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 hover:border-rose-400 hover:text-rose-700"
          >
            {t({ ru: 'Очистить статистику глаголов', pl: 'Wyczyść statystyki czasowników' })}
          </button>
        )}
      </div>

      {confirmReset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm">
          <span className="text-rose-900">
            {t({
              ru: `Удалить ${answers(s.all.total)} по глаголам? Статистика и прогресс по глаголам обнулятся (другие модули не затронуты), отменить это нельзя.`,
              pl: `Usunąć ${answers(s.all.total)} z czasowników? Statystyki i postępy czasowników zostaną wyzerowane (inne moduły bez zmian). Tego nie da się cofnąć.`,
            })}
            {resetError && <b className="block">{t({ ru: 'Не удалось очистить — попробуй ещё раз.', pl: 'Nie udało się wyczyścić — spróbuj jeszcze raz.' })}</b>}
          </span>
          <span className="flex gap-2">
            <button onClick={reset} className="rounded-lg bg-rose-600 px-4 py-1.5 font-medium text-white hover:bg-rose-700">
              {t({ ru: 'Да, удалить', pl: 'Tak, usuń' })}
            </button>
            <button onClick={() => setConfirmReset(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 hover:border-slate-400">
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
          hint={t({ ru: 'дней подряд с глаголами', pl: 'dni z czasownikami z rzędu' })}
        />
        <StatTile label={t({ ru: 'С опечаткой', pl: 'Z literówką' })} value={String(s.typos)} hint={t({ ru: 'засчитано', pl: 'zaliczone' })} />
      </div>

      <ActivityCard days={s.activity} />

      <LevelsToolbar label={t({ ru: 'Уровни и динамика:', pl: 'Poziomy i postępy:' })}>
        <span className="flex flex-wrap gap-1">
          {MODE_ORDER.map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-full border px-3 py-1 text-sm transition ${
                mode === m ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {MODE_INFO[m].title}
            </button>
          ))}
        </span>
      </LevelsToolbar>
      <MemoryLevelsCard
        levels={mem.levels}
        th={mem.th}
        history={mem.history}
        items={{
          render: (key) => {
            const it = mem.byKey.get(key);
            return it ? <FormLine lemma={it.lemma} cell={it.cell} sentence={it.sentence} copula={it.copula} /> : key;
          },
        }}
      />
      <MemoryHistoryCard history={mem.history} th={mem.th} />

      <HardWordsCard
        progress={s.words}
        title={t({ ru: 'Трудные слова', pl: 'Trudne słowa' })}
        noun={{ ru: 'глаголов', pl: 'czasowników' }}
        label={(lemma) => <b lang="pl">{lemma}</b>}
        // в карточке — трудные глаголы по всем режимам; «Тренировать (N)» — все режимы, чтобы дать те же N
        onTrain={() =>
          navigate('/train/verbs', { state: { preset: { pool: 'hard', hard: false, top: 0, modes: MODE_ORDER } } })
        }
      />

      <Card
        title={t({ ru: 'Трудные места', pl: 'Trudne miejsca' })}
        hint={t({
          ru: 'Формы и предложения с ошибками (не меньше 2 ответов), сначала худшие.',
          pl: 'Formy i zdania z błędami (co najmniej 2 odpowiedzi), najpierw najsłabsze.',
        })}
      >
        {s.problems.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t({ ru: 'Пока нет — нужно хотя бы 2 ответа по форме и хотя бы одна ошибка.', pl: 'Na razie brak — potrzeba co najmniej 2 odpowiedzi i choć jednego błędu.' })}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {s.problems.map((p) => (
              <li key={p.itemId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                <span>
                  <FormLine lemma={p.lemma} cell={p.cell} sentence={p.sentence} copula={p.copula} />
                  {p.lastWrong && (
                    <span className="block text-xs text-slate-500">
                      {t({ ru: 'последний неверный ответ', pl: 'ostatnia błędna odpowiedź' })}:{' '}
                      <s className="text-rose-600" lang="pl">
                        {p.lastWrongMode === 'identify' ? cellLabel(p.lastWrong) : p.lastWrong}
                      </s>
                    </span>
                  )}
                </span>
                <span className="tabular-nums text-slate-600">
                  {t({ ru: `${p.errors} из ${p.total} неверно`, pl: `${p.errors} z ${p.total} błędnie` })} · {pct(p.accuracy)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title={t({ ru: 'Путаница: нужна → выбрана', pl: 'Pomyłki: potrzebna → wybrana' })}
        hint={t({
          ru: 'Какую форму ставили вместо нужной: ответ совпал с другой клеткой таблицы.',
          pl: 'Jaką formę wstawiano zamiast potrzebnej: odpowiedź pasowała do innej komórki tabeli.',
        })}
      >
        {s.confusions.length === 0 ? (
          <p className="text-sm text-slate-500">{t({ ru: 'Таких ошибок пока не было.', pl: 'Takich błędów jeszcze nie było.' })}</p>
        ) : (
          <div className="space-y-1.5">
            {s.confusions.map((c) => (
              <div key={`${c.expected}>${c.given}`} className="grid grid-cols-[1fr_5rem_2rem] items-center gap-3 text-sm sm:grid-cols-[1fr_8rem_2rem]">
                <span className="min-w-0 text-slate-700">
                  {cellLabel(c.expected)} <span className="text-slate-400">→</span> <span className="text-rose-700">{cellLabel(c.given)}</span>
                </span>
                <div className="h-3 rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-beak-500" style={{ width: `${(c.count / confMax) * 100}%` }} />
                </div>
                <span className="text-right tabular-nums text-slate-600">{c.count}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title={t({ ru: 'По режиму', pl: 'Według trybu ćwiczeń' })}>
          <AccuracyBars rows={MODE_ORDER.map((m) => ({ key: m, label: MODE_INFO[m].title, bucket: s.modes.get(m) }))} />
        </Card>
        <Card
          title={t({ ru: 'jest / są: по правилу', pl: 'jest / są: według reguły' })}
          hint={t({ ru: 'Какие ловушки согласования не даются.', pl: 'Które pułapki uzgodnienia sprawiają kłopot.' })}
        >
          <AccuracyBars rows={COPULA_RULES.map((r) => ({ key: r, label: COPULA_RULE_INFO[r].short, bucket: s.rules.get(r) }))} />
        </Card>
        <Card title={t({ ru: 'По виду формы', pl: 'Według rodzaju formy' })}>
          <AccuracyBars rows={KINDS.map((k) => ({ key: k, label: KIND_LABELS[k], bucket: s.kinds.get(k) }))} />
        </Card>
        <Card title={t({ ru: 'По лицу', pl: 'Według osoby' })}>
          <AccuracyBars
            rows={['1', '2', '3'].map((p) => ({ key: p, label: t({ ru: `${p}-е лицо`, pl: `${p}. osoba` }), bucket: s.persons.get(p) }))}
          />
        </Card>
        <Card title={t({ ru: 'По числу и роду', pl: 'Według liczby i rodzaju' })}>
          <AccuracyBars rows={NUMBER_GENDER.map(([k, label]) => ({ key: k, label: label(), bucket: s.numGender.get(k) }))} />
        </Card>
        <Card title={t({ ru: 'По виду глагола', pl: 'Według aspektu' })}>
          <AccuracyBars rows={(['impf', 'pf'] as const).map((a) => ({ key: a, label: ASPECT_FULL[a], bucket: s.aspects.get(a) }))} />
        </Card>
        <Card
          title={t({ ru: 'Неправильные формы', pl: 'Formy nieregularne' })}
          hint={t({ ru: 'Формы, которые не строятся по аналогии: zrób, weź, jadłabym', pl: 'Formy, których nie tworzy się przez analogię: zrób, weź, jadłabym' })}
        >
          <AccuracyBars
            rows={[
              { key: 'hard', label: t({ ru: 'Неправильные', pl: 'Nieregularne' }), bucket: s.hard.with.total ? s.hard.with : undefined },
              { key: 'plain', label: t({ ru: 'Обычные', pl: 'Zwykłe' }), bucket: s.hard.without.total ? s.hard.without : undefined },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}
