import type { ReactNode } from 'react';
import type { VerbSentence } from '../types';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);

/** Подсветить слова-подсказки (целым словом; без lookbehind — его нет в старом Safari). */
function withClues(text: string, clues: string[], on: boolean, key: string): ReactNode[] {
  if (!on || !clues.length) return [text];
  const re = new RegExp(clues.map(escapeRe).join('|'), 'giu');
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (isLetter(text[start - 1]) || isLetter(text[end])) continue;
    if (start > last) out.push(text.slice(last, start));
    out.push(
      <mark key={`${key}-${start}`} className="rounded bg-beak-300/70 px-0.5">
        {m[0]}
      </mark>,
    );
    last = end;
  }
  out.push(text.slice(last));
  return out;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Предложение с пропуском: до ответа — черта и глагол в скобках, после — правильная форма
 * и подсвеченные слова, по которым она выбирается.
 */
export function VerbSentenceView({
  sentence,
  answer,
}: {
  sentence: Pick<VerbSentence, 'text' | 'ru' | 'lemma' | 'clue'>;
  answer?: { text: string; ok: boolean };
}) {
  const [before, after] = sentence.text.split('{0}');
  const atStart = before.trim() === '';
  const clues = !!answer;
  return (
    <div className="space-y-2">
      <p className="text-2xl leading-relaxed" lang="pl">
        {withClues(before, sentence.clue, clues, 'b')}
        {answer ? (
          <b className={answer.ok ? 'text-emerald-700' : 'text-brand-700'}>{atStart ? capitalize(answer.text) : answer.text}</b>
        ) : (
          <>
            <span className="inline-block min-w-24 border-b-2 border-slate-400 text-center">&nbsp;</span>
            {sentence.lemma && <span className="ml-1 text-lg text-slate-500">({sentence.lemma})</span>}
          </>
        )}
        {withClues(after, sentence.clue, clues, 'a')}
      </p>
      <p className="text-slate-500">{sentence.ru}</p>
    </div>
  );
}
