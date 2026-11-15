import { useEffect, useState } from 'react';
import type { Chunk } from '../types';
import { phrases } from '../labels';
import { Intro } from './Intro';

/**
 * Ступень «Знакомство» (SPEC §12.3): полистать карточки, чтобы освежить фразы.
 * Ответов нет — Attempt не пишется, статусы и ступени не меняются.
 */
export function CardsReview({
  chunks,
  onMarkKnown,
  onAgain,
  onSetup,
}: {
  chunks: Chunk[];
  onMarkKnown: (chunkId: string) => void;
  onAgain: () => void;
  onSetup: () => void;
}) {
  // «Уже знаю» убирает карточку из колоды
  const [deck, setDeck] = useState(chunks);
  const [index, setIndex] = useState(0);
  const done = index >= deck.length;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index]);

  if (done)
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Карточки пролистаны</h1>
        <p className="text-slate-600">
          {deck.length ? `Просмотрено: ${deck.length} ${phrases(deck.length)}.` : 'Карточек не осталось.'} В статистику
          это не идёт — проверить себя можно на других ступенях.
        </p>
        <div className="flex flex-wrap gap-2">
          {deck.length > 0 && (
            <button
              onClick={() => setIndex(0)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500"
            >
              Пролистать ещё раз
            </button>
          )}
          <button onClick={onAgain} className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700">
            Другие карточки
          </button>
          <button onClick={onSetup} className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500">
            К настройке
          </button>
        </div>
      </div>
    );

  const chunk = deck[index];
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            Карточка {index + 1} из {deck.length}
          </span>
          <span className="flex items-center gap-3 sm:gap-4">
            <button onClick={() => setIndex((i) => i - 1)} disabled={index === 0} className="hover:text-slate-900 disabled:opacity-40">
              ← Назад
            </button>
            <button onClick={onSetup} className="hover:text-slate-900">
              Завершить
            </button>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${(index / deck.length) * 100}%` }} />
        </div>
      </div>
      <Intro
        key={`${index}:${chunk.id}`}
        chunk={chunk}
        badge="Знакомство"
        doneLabel="Дальше"
        onDone={() => setIndex((i) => i + 1)}
        onKnown={() => {
          onMarkKnown(chunk.id);
          setDeck((d) => d.filter((c) => c.id !== chunk.id));
        }}
      />
    </div>
  );
}
