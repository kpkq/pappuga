import { useEffect, useState } from 'react';
import { topicsById } from '../data';
import type { Chunk } from '../types';
import { ChunkDetails } from './ChunkCard';

/**
 * Знакомство с чанком: карточка-переворот. Попытку не пишет.
 * Enter / пробел — перевернуть, затем Enter — «Понятно» (doneLabel).
 */
export function Intro({
  chunk,
  onDone,
  onKnown,
  badge = 'Новая фраза',
  doneLabel = 'Понятно',
}: {
  chunk: Chunk;
  onDone: () => void;
  onKnown: () => void;
  badge?: string;
  doneLabel?: string;
}) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!flipped) setFlipped(true);
        else if (e.key === 'Enter') onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, onDone]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{badge}</span>
        {topicsById.get(chunk.topic)?.title}
      </div>
      {!flipped ? (
        <button
          onClick={() => setFlipped(true)}
          className="flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-center transition hover:border-brand-500"
        >
          <span className="text-3xl font-semibold" lang="pl">
            {chunk.pl}
          </span>
          <span className="text-sm text-slate-400">Нажми, чтобы перевернуть · Enter</span>
        </button>
      ) : (
        <div className="space-y-4 rounded-2xl border-2 border-brand-200 bg-white p-6">
          <ChunkDetails chunk={chunk} />
          <button
            onClick={onDone}
            className="rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
          >
            {doneLabel} <span className="ml-1 text-sm opacity-70">Enter</span>
          </button>
        </div>
      )}
      <KnownButton onClick={onKnown} />
    </div>
  );
}

function KnownButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-sm text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
      title="Фраза больше не будет попадаться в тренировках. Вернуть можно в настройке подхода."
    >
      Уже знаю — не показывать
    </button>
  );
}
