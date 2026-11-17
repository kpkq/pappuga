import type { Chunk } from '../types';
import { ExampleText } from './ExampleText';

/** Всё о чанке: перевод, управление, ловушка русского, пояснение, примеры. Для знакомства и обратной связи. */
export function ChunkDetails({ chunk, showHeader = true }: { chunk: Chunk; showHeader?: boolean }) {
  return (
    <div className="space-y-3">
      {showHeader && (
        <div>
          <div className="text-xl font-semibold" lang="pl">
            {chunk.pl}
          </div>
          <div className="text-slate-600">{chunk.ru}</div>
        </div>
      )}
      {chunk.variants && chunk.variants.length > 0 && (
        <div className="text-sm">
          <div className="text-slate-500">Так же:</div>
          <ul className="mt-1 space-y-0.5">
            {chunk.variants.map((v) => (
              <li key={v.pl}>
                <b lang="pl">{v.pl}</b> <span className="text-slate-500">— {v.ru}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {chunk.pattern && (
        <div className="text-sm">
          <span className="text-slate-500">Управление: </span>
          <b lang="pl">{chunk.pattern}</b>
        </div>
      )}
      {chunk.l1Trap && (
        <div className="rounded-lg border border-beak-300 bg-beak-300/30 px-3 py-2 text-sm text-slate-800">
          <b>⚠️ Ловушка русского.</b> {chunk.l1Trap}
        </div>
      )}
      {chunk.note && <p className="text-sm text-slate-600">{chunk.note}</p>}
      <ul className="space-y-1.5 text-sm">
        {chunk.examples.map((ex, i) => (
          <li key={i}>
            <span lang="pl">
              <ExampleText text={ex.text} fill={<b className="text-brand-700">{ex.answer}</b>} />
            </span>
            <span className="block text-slate-500">{ex.ru}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
