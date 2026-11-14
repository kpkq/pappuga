import type { ReactNode } from 'react';
import { triggerBase } from '../exercises';
import type { Sentence } from '../types';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Подсвечивает слово-триггер в куске текста, если оно там есть дословно. */
function withTrigger(text: string, trigger: string | undefined, keyPrefix: string): ReactNode[] {
  if (!trigger) return [text];
  const re = new RegExp(`(?<!\\p{L})(${escapeRe(trigger)})(?!\\p{L})`, 'giu');
  const parts = text.split(re);
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <mark key={`${keyPrefix}-${i}`} className="rounded bg-amber-200 px-0.5">
        {p}
      </mark>
    ) : (
      p
    ),
  );
}

/**
 * Предложение со слотами. Активный слот рендерится через `active`,
 * остальные слоты заполняются правильными ответами.
 */
export function SentenceView({
  sentence,
  slotIdx,
  active,
  highlightTrigger = false,
}: {
  sentence: Sentence;
  slotIdx: number;
  active: ReactNode;
  highlightTrigger?: boolean;
}) {
  const trigger = highlightTrigger ? triggerBase(sentence.slots[slotIdx].trigger.word) : undefined;
  const parts = sentence.text.split(/(\{\d+\})/);
  return (
    <p className="text-2xl leading-relaxed">
      {parts.map((part, i) => {
        const m = part.match(/^\{(\d+)\}$/);
        if (!m) return <span key={i}>{withTrigger(part, trigger, String(i))}</span>;
        const idx = Number(m[1]);
        if (idx === slotIdx) return <span key={i}>{active}</span>;
        return <span key={i}>{sentence.slots[idx]?.answer}</span>;
      })}
    </p>
  );
}

export function Blank() {
  return <span className="inline-block min-w-24 border-b-2 border-slate-400 text-center">&nbsp;</span>;
}
