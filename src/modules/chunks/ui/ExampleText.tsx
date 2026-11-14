import type { ReactNode } from 'react';

/** Предложение примера: на месте {0} — переданный узел (пропуск, ответ, подсветка). */
export function ExampleText({ text, fill }: { text: string; fill: ReactNode }) {
  const [before, after = ''] = text.split('{0}');
  return (
    <>
      {before}
      {fill}
      {after}
    </>
  );
}

export const Gap = () => (
  <span className="mx-0.5 inline-block min-w-24 border-b-2 border-dashed border-slate-400 align-baseline">&nbsp;</span>
);
