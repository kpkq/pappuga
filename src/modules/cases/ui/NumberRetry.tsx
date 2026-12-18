import { useRef, useState } from 'react';
import { numberSlip, type CasesExercise } from '../exercises';
import { adjectives, lexemes } from '../data';
import type { GNumber } from '../types';
import { t } from '../../../core/i18n';

/**
 * «Не то число» (§6): если существительное введено в нужном падеже, но в другом числе,
 * ответ не проверяется — подсказка и ещё одна попытка (одна на задание). Попытка не пишется.
 * guard(given, record): вызывает record, если переответить не предлагаем.
 */
export function useNumberRetry(ex: CasesExercise, need: GNumber) {
  const [slip, setSlip] = useState<string | null>(null);
  const used = useRef(false);

  const guard = (given: string, record: () => void) => {
    if (!used.current && numberSlip(ex, given, { lexemes, adjectives })) {
      used.current = true;
      setSlip(given.trim());
      return;
    }
    setSlip(null);
    record();
  };

  const note = slip && (
    <p role="status" className="rounded-lg border border-beak-300 bg-beak-300/30 px-4 py-3 text-sm text-slate-800">
      {need === 'sg'
        ? t({
            ru: `«${slip}» — это множественное число, а нужно `,
            pl: `„${slip}” to liczba mnoga, a potrzebna jest `,
          })
        : t({
            ru: `«${slip}» — это единственное число, а нужно `,
            pl: `„${slip}” to liczba pojedyncza, a potrzebna jest `,
          })}
      <b>{need === 'sg' ? t({ ru: 'единственное', pl: 'pojedyncza' }) : t({ ru: 'множественное', pl: 'mnoga' })}</b>.{' '}
      {t({ ru: 'Падеж верный — попробуй ещё раз.', pl: 'Przypadek dobry — spróbuj jeszcze raz.' })}
    </p>
  );

  return { guard, note };
}
