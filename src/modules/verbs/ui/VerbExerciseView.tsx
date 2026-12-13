import { useEffect, useRef, useState } from 'react';
import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { attemptOk } from '../../../core/types';
import { t } from '../../../core/i18n';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import {
  cellForms,
  gradeChoice,
  gradeIdentify,
  gradeTable,
  gradeTyped,
  kindOf,
  sentenceOf,
  type AnyCell,
  type Kind,
  type VerbExercise,
} from '../exercises';
import { ASPECT_LABELS, cellLabel, cellWho, KIND_LABELS } from '../labels';
import type { Verb } from '../types';
import { VerbSentenceView } from './VerbSentenceView';

/** Кто: «ja (ж.)» — для подсказки задания. */
export const whoOf = (cell: AnyCell) => cellWho(cell);

/** Подсказка к вводу для составных форм. */
function inputHint(cell: VerbExercise['cell']): string | null {
  const kind = kindOf(cell);
  if (cell === 'imp:3sg' || cell === 'imp:3pl') return t({ ru: 'Впиши вместе с «niech».', pl: 'Wpisz razem z „niech”.' });
  if (kind === 'pol')
    return t({
      ru: 'Целиком: niech pan… (или proszę + инфинитив).',
      pl: 'W całości: niech pan… (albo proszę + bezokolicznik).',
    });
  if (kind === 'neg') return t({ ru: 'Целиком, с «nie».', pl: 'W całości, z „nie”.' });
  if (kind === 'gdyby')
    return t({
      ru: 'Целиком: gdybym…, gdybyś… + форма глагола.',
      pl: 'W całości: gdybym…, gdybyś… + forma czasownika.',
    });
  return null;
}

function VerbHeading({ verb }: { verb: Verb }) {
  return (
    <p className="text-3xl font-semibold" lang="pl">
      {verb.lemma}
      <span className="ml-3 text-base font-normal text-slate-500">
        {verb.translation} · {ASPECT_LABELS[verb.aspect]}
      </span>
    </p>
  );
}

/** Варианты 1–4 с клавишами. */
function Options<T>({
  items,
  label,
  isRight,
  isChosen,
  answered,
  onPick,
  lang,
}: {
  items: T[];
  label: (x: T) => string;
  isRight: (x: T) => boolean;
  isChosen: (x: T) => boolean;
  answered: boolean;
  onPick: (x: T) => void;
  lang?: string;
}) {
  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= items.length) onPick(items[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, items, onPick]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((o, i) => {
        let cls = 'border-slate-200 bg-white hover:border-slate-400';
        if (answered) {
          if (isRight(o)) cls = 'border-emerald-500 bg-emerald-50';
          else if (isChosen(o)) cls = 'border-rose-500 bg-rose-50';
          else cls = 'border-slate-200 bg-white opacity-50';
        }
        return (
          <button
            key={label(o)}
            disabled={answered}
            onClick={() => onPick(o)}
            className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-lg transition ${cls}`}
            lang={lang}
          >
            <span className="text-xs text-slate-400">{i + 1}</span>
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}

/** «Заполни таблицу»: поле на каждую клетку, Enter — к следующему, на последнем — проверить. */
function TableAnswer({
  ex,
  verb,
  attempt,
  onAnswer,
}: {
  ex: VerbExercise;
  verb: Verb;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const cells = ex.table ?? [ex.cell];
  const [values, setValues] = useState<string[]>(() => cells.map(() => ''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const answered = attempt !== null;
  const results = attempt ? [attempt, ...(attempt.parts ?? [])] : [];
  useEffect(() => {
    if (!answered) refs.current[0]?.focus();
  }, [answered]);

  const submit = () => onAnswer(gradeTable(verb, ex, values));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!answered) submit();
      }}
    >
      <table className="w-full max-w-md text-lg">
        <tbody>
          {cells.map((c, i) => {
            const r = results[i];
            const tone = !r ? 'border-slate-300' : r.correct ? 'border-emerald-500 bg-emerald-50' : 'border-rose-500 bg-rose-50';
            return (
              <tr key={c}>
                <th className="w-24 py-1 pr-3 text-left align-top font-normal whitespace-nowrap text-slate-500 sm:w-28" lang="pl">
                  <span className="inline-block pt-2">{cellWho(c).pron}</span>
                </th>
                <td className="py-1">
                  <input
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    value={answered ? (r?.given ?? values[i]) : values[i]}
                    disabled={answered}
                    lang="pl"
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && i < cells.length - 1) {
                        e.preventDefault();
                        refs.current[i + 1]?.focus();
                      }
                    }}
                    className={`w-full rounded-lg border-2 px-3 py-1.5 outline-none focus:border-brand-600 ${tone}`}
                  />
                  {r && !r.correct && (
                    <b className="block px-1 pt-0.5 text-base text-emerald-700" lang="pl">
                      {cellForms(verb, c).join(' / ')}
                    </b>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!answered && (
        <button type="submit" className="rounded-lg bg-brand-600 px-5 py-2 font-medium text-white hover:bg-brand-700">
          {t({ ru: 'Проверить', pl: 'Sprawdź' })}
        </button>
      )}
    </form>
  );
}

/** Задание: глагол → вид задания и лицо; ввод, 4 варианта, «Определи форму» или таблица. */
export function VerbExerciseView({
  ex,
  verb,
  attempt,
  onAnswer,
}: {
  ex: VerbExercise;
  verb: Verb;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const answered = attempt !== null;
  const kind = kindOf(ex.cell) as Kind;

  const sentence = sentenceOf(ex.sentence);
  if (ex.mode === 'sentence' && sentence) {
    const right = cellForms(verb, ex.cell)[0];
    return (
      <div className="space-y-6">
        <VerbSentenceView sentence={sentence} answer={attempt ? { text: right, ok: attemptOk(attempt) } : undefined} />
        {!answered && inputHint(ex.cell) && <p className="text-sm text-slate-500">{t({ ru: 'Впиши в пропуск всю конструкцию.', pl: 'Wpisz w lukę całą konstrukcję.' })}</p>}
        <TypeAnswer
          disabled={answered}
          state={attempt ? (attemptOk(attempt) ? 'correct' : 'wrong') : undefined}
          onSubmit={(v) => onAnswer(gradeTyped(verb, ex, v))}
        />
      </div>
    );
  }

  if (ex.mode === 'identify' && ex.idOptions) {
    const shown = cellForms(verb, ex.cell)[0];
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <p className="text-3xl font-semibold" lang="pl">
            {shown}
          </p>
          <p className="text-slate-500">
            <span lang="pl">{verb.lemma}</span> · {verb.translation} · {ASPECT_LABELS[verb.aspect]} —{' '}
            {t({ ru: 'что это за форма?', pl: 'co to za forma?' })}
          </p>
        </div>
        <Options
          items={ex.idOptions}
          label={(c) => cellLabel(c, verb.aspect)}
          isRight={(c) => c === ex.cell}
          isChosen={(c) => c === attempt?.given}
          answered={answered}
          onPick={(c) => onAnswer(gradeIdentify(verb, ex, c))}
        />
      </div>
    );
  }

  const who = whoOf(ex.cell);
  const hint = inputHint(ex.cell);
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <VerbHeading verb={verb} />
        <p className="text-xl">
          → <b>{KIND_LABELS[kind]}</b>
          {ex.mode !== 'table' && (
            <>
              ,{' '}
              <b lang="pl" className="text-brand-700">
                {who.pron}
              </b>
              {who.hint && <span className="ml-1.5 text-base text-slate-500">({who.hint})</span>}
            </>
          )}
        </p>
        {ex.mode === 'table' && kind === 'cond' && (
          <p className="text-sm text-slate-500">
            {['f', 'other'].includes(ex.cell.split(':')[2])
              ? t({
                  ru: 'Говорят женщины: ja, ty, ona — ж. р., my, wy, one — не м.-личн.',
                  pl: 'Mówią kobiety: ja, ty, ona — r. ż., my, wy, one — niemęskoosobowe.',
                })
              : t({
                  ru: 'Говорят мужчины: ja, ty, on — м. р., my, wy, oni — м.-личн.',
                  pl: 'Mówią mężczyźni: ja, ty, on — r. m., my, wy, oni — męskoosobowe.',
                })}
          </p>
        )}
        {hint && ex.mode === 'conjugate' && <p className="text-sm text-slate-500">{hint}</p>}
        {ex.mode === 'table' && kind === 'imp' && (
          <p className="text-sm text-slate-500">
            {t({
              ru: 'В 3 лице — вместе с «niech».',
              pl: 'W 3. osobie — razem z „niech”.',
            })}
          </p>
        )}
      </div>

      {ex.mode === 'table' ? (
        <TableAnswer ex={ex} verb={verb} attempt={attempt} onAnswer={onAnswer} />
      ) : ex.options ? (
        <Options
          items={ex.options}
          label={(o) => o.form}
          isRight={(o) => o.cell === ex.cell}
          isChosen={(o) => o.form === attempt?.given}
          answered={answered}
          onPick={(o) => onAnswer(gradeChoice(verb, ex, o))}
          lang="pl"
        />
      ) : (
        <TypeAnswer
          disabled={answered}
          state={attempt ? (attemptOk(attempt) ? 'correct' : 'wrong') : undefined}
          onSubmit={(v) => onAnswer(gradeTyped(verb, ex, v))}
        />
      )}
    </div>
  );
}
