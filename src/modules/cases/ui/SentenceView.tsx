import type { ReactNode } from 'react';
import { triggerBase } from '../exercises';
import { NUMBER_LABELS } from '../labels';
import type { GNumber, Sentence } from '../types';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);

/**
 * Подсвечивает слово-триггер в куске текста, если оно там есть дословно (целым словом).
 * Без lookbehind в регулярке — его не понимает Safari до 16.4.
 */
function withTrigger(text: string, trigger: string | undefined, keyPrefix: string): ReactNode[] {
  if (!trigger) return [text];
  const re = new RegExp(escapeRe(trigger), 'giu');
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (isLetter(text[start - 1]) || isLetter(text[end])) continue; // часть другого слова
    if (start > last) out.push(text.slice(last, start));
    out.push(
      <mark key={`${keyPrefix}-${start}`} className="rounded bg-amber-200 px-0.5">
        {m[0]}
      </mark>,
    );
    last = end;
  }
  out.push(text.slice(last));
  return out;
}

/**
 * Предложение со слотами. Активный слот рендерится через `active`,
 * остальные слоты заполняются правильными ответами.
 */
export function SentenceView({
  sentence,
  slotIdx,
  active,
  pair,
  highlightTrigger = false,
}: {
  sentence: Sentence;
  slotIdx: number;
  active: ReactNode;
  /** Второй пропуск парного задания: номер слота и что в нём показать */
  pair?: { slotIdx: number; active: ReactNode };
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
        if (pair && idx === pair.slotIdx) return <span key={i}>{pair.active}</span>;
        return <span key={i}>{sentence.slots[idx]?.answer}</span>;
      })}
    </p>
  );
}

export function Blank() {
  return <span className="inline-block min-w-24 border-b-2 border-slate-400 text-center">&nbsp;</span>;
}

/** Подсказка числа к лемме: без неё «kot» в пропуске может быть и kota, и kotów. */
export function NumberHint({ number }: { number: GNumber }) {
  return (
    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-slate-600">
      {NUMBER_LABELS[number]}
    </span>
  );
}
