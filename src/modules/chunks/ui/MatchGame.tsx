import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isPair, makeRounds } from '../match';
import type { Chunk } from '../types';

type Side = 'pl' | 'ru';
interface Pick {
  side: Side;
  id: string;
}

/** Цвета собранных пар: обе половинки красятся одинаково — видно, что с чем. */
const PAIR_COLORS = [
  'border-sky-400 bg-sky-50 text-sky-900',
  'border-violet-400 bg-violet-50 text-violet-900',
  'border-amber-400 bg-amber-50 text-amber-900',
  'border-teal-400 bg-teal-50 text-teal-900',
  'border-fuchsia-400 bg-fuchsia-50 text-fuchsia-900',
];
const PAIR_DOTS = ['bg-sky-400', 'bg-violet-400', 'bg-amber-400', 'bg-teal-400', 'bg-fuchsia-400'];

/** Клавиши: польские фразы — 1…5, переводы — Q…T (по физической клавише, раскладка не важна). */
const PL_KEYS = ['1', '2', '3', '4', '5'];
const RU_KEYS = ['Q', 'W', 'E', 'R', 'T'];

interface Matched {
  /** id польской фразы → номер пары в раунде (он же цвет) */
  pl: Map<string, number>;
  /** id перевода → номер пары */
  ru: Map<string, number>;
}
const NO_MATCHES: Matched = { pl: new Map(), ru: new Map() };

const fmtTime = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Ступень «Знакомство»: сопоставить польские фразы с переводом (SPEC §12.3).
 * Ответов не пишет — Attempt нет, статусы и ступени не меняются.
 * С onContinue — разминка перед подходом с новыми фразами: в итоге одна главная кнопка «К заданиям».
 */
export function MatchGame({
  chunks,
  onAgain,
  onSetup,
  onContinue,
}: {
  chunks: Chunk[];
  onAgain?: () => void;
  onSetup: () => void;
  onContinue?: () => void;
}) {
  // «Ещё раз» — те же фразы, заново перемешанные
  const [run, setRun] = useState(0);
  const rounds = useMemo(() => makeRounds(chunks), [chunks, run]);
  const [round, setRound] = useState(0);
  const [matched, setMatched] = useState<Matched>(NO_MATCHES);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [wrong, setWrong] = useState<Pick[]>([]);
  const [mistakes, setMistakes] = useState<Map<string, number>>(new Map());
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  const r = rounds[round];
  const roundDone = !!r && matched.pl.size === r.left.length;
  const finished = !r;
  const errors = [...mistakes.values()].reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (finished) setElapsed(Date.now() - startedAt.current);
  }, [finished]);

  useEffect(() => {
    if (!wrong.length) return;
    const t = setTimeout(() => setWrong([]), 450);
    return () => clearTimeout(t);
  }, [wrong]);

  const nextRound = useCallback(() => {
    setRound((i) => i + 1);
    setMatched(NO_MATCHES);
    setPicked(null);
    window.scrollTo({ top: 0 });
  }, []);

  const restart = () => {
    setRun((n) => n + 1);
    setRound(0);
    setMatched(NO_MATCHES);
    setPicked(null);
    setMistakes(new Map());
    setCombo(0);
    setBestCombo(0);
    startedAt.current = Date.now();
  };

  const choose = useCallback(
    (p: Pick) => {
      if (!r || roundDone || (p.side === 'pl' ? matched.pl : matched.ru).has(p.id)) return;
      if (!picked || picked.side === p.side) {
        // первый выбор или передумал в том же столбце
        setPicked(picked?.side === p.side && picked.id === p.id ? null : p);
        return;
      }
      const byId = new Map(r.left.map((c) => [c.id, c]));
      const pl = byId.get(p.side === 'pl' ? p.id : picked.id)!;
      const ru = byId.get(p.side === 'ru' ? p.id : picked.id)!;
      setPicked(null);
      if (isPair(pl, ru)) {
        const n = matched.pl.size;
        setMatched((m) => ({
          pl: new Map(m.pl).set(pl.id, n),
          ru: new Map(m.ru).set(ru.id, n),
        }));
        setCombo(combo + 1);
        setBestCombo((b) => Math.max(b, combo + 1));
      } else {
        setWrong([picked, p]);
        setCombo(0);
        setMistakes((m) => new Map(m).set(pl.id, (m.get(pl.id) ?? 0) + 1));
      }
    },
    [r, roundDone, matched, picked, combo],
  );

  // клавиатура: 1…5 и Q…T — выбрать, Enter — следующий раунд
  useEffect(() => {
    if (!r) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (roundDone && e.key === 'Enter') {
        e.preventDefault();
        nextRound();
        return;
      }
      const li = PL_KEYS.findIndex((k) => e.code === `Digit${k}` || e.code === `Numpad${k}`);
      if (li >= 0 && r.left[li]) return choose({ side: 'pl', id: r.left[li].id });
      const ri = RU_KEYS.findIndex((k) => e.code === `Key${k}`);
      if (ri >= 0 && r.right[ri]) choose({ side: 'ru', id: r.right[ri].id });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [r, roundDone, choose, nextRound]);

  if (finished) {
    const missed = chunks.filter((c) => mistakes.has(c.id));
    const stars = errors === 0 ? 3 : errors <= Math.max(1, Math.round(chunks.length * 0.2)) ? 2 : 1;
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <div className="text-5xl tracking-widest">
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < stars ? 'animate-pop inline-block' : 'inline-block opacity-20 grayscale'}>
                ⭐
              </span>
            ))}
          </div>
          <h1 className="mt-3 text-2xl font-bold">
            {stars === 3 ? 'Идеально!' : stars === 2 ? 'Хорошо!' : 'Все пары собраны'}
          </h1>
          <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
            <Stat label="фраз" value={String(chunks.length)} />
            <Stat label="ошибок" value={String(errors)} />
            <Stat label="время" value={fmtTime(elapsed)} />
          </div>
          {bestCombo >= 3 && <p className="mt-3 text-sm text-slate-600">🔥 Лучшая серия: {bestCombo} пар подряд</p>}
        </div>

        {missed.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">Путал — стоит глянуть ещё раз</h2>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {missed.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3">
                  <span>
                    <b lang="pl">{c.pl}</b> <span className="text-slate-500">— {c.ru}</span>
                  </span>
                  <span className="text-sm text-rose-600">×{mistakes.get(c.id)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-xs text-slate-500">
          {onContinue
            ? 'Теперь эти фразы будут в заданиях — узнать, вставить в пример, написать самому.'
            : 'В статистику это не идёт — проверить себя можно на других ступенях.'}
        </p>
        {onContinue ? (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onContinue}
              autoFocus
              className="rounded-lg bg-brand-600 px-5 py-2 font-medium text-white hover:bg-brand-700"
            >
              К заданиям →
            </button>
            <button
              onClick={restart}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500"
            >
              ↻ Ещё раз
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={restart}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500"
            >
              ↻ Ещё раз
            </button>
            <button
              onClick={onAgain}
              className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
            >
              Другие фразы
            </button>
            <button
              onClick={onSetup}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500"
            >
              К настройке
            </button>
          </div>
        )}
      </div>
    );
  }

  const tile = (side: Side, c: Chunk, i: number) => {
    const pair = (side === 'pl' ? matched.pl : matched.ru).get(c.id);
    const done = pair !== undefined;
    const sel = picked?.side === side && picked.id === c.id;
    const bad = wrong.some((w) => w.side === side && w.id === c.id);
    const tone = done
      ? `${PAIR_COLORS[pair % PAIR_COLORS.length]} animate-pop`
      : bad
        ? 'border-rose-400 bg-rose-50 text-rose-800 animate-shake'
        : sel
          ? 'border-slate-900 bg-white -translate-y-0.5 shadow-lg shadow-slate-300/60'
          : 'border-slate-200 bg-white shadow-sm hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md';
    const keyLabel = (side === 'pl' ? PL_KEYS : RU_KEYS)[i];
    return (
      <button
        key={c.id}
        onClick={() => choose({ side, id: c.id })}
        disabled={done || roundDone}
        lang={side === 'pl' ? 'pl' : undefined}
        className={`group relative flex min-h-16 w-full touch-manipulation items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left transition duration-150 disabled:cursor-default ${tone}`}
      >
        {done ? (
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PAIR_DOTS[pair % PAIR_DOTS.length]}`} />
        ) : (
          <kbd className="hidden h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 font-sans text-[10px] text-slate-400 sm:flex">
            {keyLabel}
          </kbd>
        )}
        <span className={side === 'pl' ? 'font-semibold' : 'text-[15px]'}>{side === 'pl' ? c.pl : c.ru}</span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700">
            🧩 Знакомство{onContinue ? ' · новые фразы' : ''}
          </span>
          <span className="flex items-center gap-1.5" aria-label={`Раунд ${round + 1} из ${rounds.length}`}>
            {rounds.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all ${
                  i < round ? 'w-2 bg-brand-600' : i === round ? 'w-6 bg-brand-600' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
          </span>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          {combo >= 2 && (
            <span key={combo} className="animate-pop inline-block font-semibold text-beak-500">
              🔥 ×{combo}
            </span>
          )}
          <span>Ошибок: {errors}</span>
          <button onClick={onSetup} className="hover:text-slate-900">
            Завершить
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wide text-slate-400">
        <span>Польский</span>
        <span>Перевод</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="space-y-2 sm:space-y-3">{r.left.map((c, i) => tile('pl', c, i))}</div>
        <div className="space-y-2 sm:space-y-3">{r.right.map((c, i) => tile('ru', c, i))}</div>
      </div>

      {roundDone ? (
        <div className="animate-pop flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-beak-400 bg-beak-300/40 px-4 py-3">
          <span className="font-semibold">
            {round + 1 < rounds.length ? 'Раунд собран! 🎉 Глянь на пары — и дальше' : 'Последний раунд собран! 🎉'}
          </span>
          <button
            onClick={nextRound}
            className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700"
          >
            {round + 1 < rounds.length ? 'Дальше →' : 'Итог →'}{' '}
            <span className="ml-1 hidden text-sm opacity-70 sm:inline">Enter</span>
          </button>
        </div>
      ) : (
        <p className="text-center text-sm text-slate-400">
          {picked ? 'Теперь выбери пару в другом столбце' : 'Нажми фразу, потом её перевод'}
          <span className="hidden sm:inline"> · клавиши 1–5 и Q–T</span>
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <div className="text-xl font-bold text-slate-900">{value}</div>
      <div className="text-slate-500">{label}</div>
    </div>
  );
}
