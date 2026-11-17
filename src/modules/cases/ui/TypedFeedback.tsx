import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import type { DeclineExercise, PronounExercise } from '../exercises';
import { isAdjAgreementError } from '../decline';
import { ADJ_COLUMN_LABELS, CASE_LABELS, NUMBER_LABELS } from '../labels';
import { lexemeForms, type Case } from '../types';
import { AdjectiveTable, LexemeTable, PronounTable } from './ParadigmTable';
import { ReferenceLink } from './ReferenceLink';

/** Обратная связь для режимов с вводом: «Просклоняй» и «Местоимения». */
export function TypedFeedback({
  ex,
  attempt,
  onNext,
}: {
  ex: DeclineExercise | PronounExercise;
  attempt: Attempt;
  onNext: () => void;
}) {
  const caseName = (c: Case) => `${CASE_LABELS[c].pl} (${CASE_LABELS[c].ru.toLowerCase()})`;
  const adj = ex.mode === 'decline' ? ex.adjective : undefined;
  const exception = ex.mode === 'decline' && !adj && ex.lexeme.exception ? ex.lexeme.exceptionNote : undefined;
  const given = attempt.givenCategory as Case | undefined;

  const lemma = ex.mode === 'decline' ? ex.lexeme.lemma : '';
  const nounPart = ex.mode === 'decline' && ex.phrase ? attempt.parts?.[0] : undefined;
  const allOk = attempt.correct && (attempt.parts ?? []).every((p) => p.correct);
  let nounNote: string | null = null;
  if (nounPart && !nounPart.correct) {
    const gc = nounPart.givenCategory as Case | undefined;
    nounNote = !nounPart.given
      ? `Существительное «${lemma}» не вписано.`
      : nounPart.diacriticOnly
        ? `«${nounPart.given}» — почти верно, проверь польские буквы.`
        : gc
          ? `«${nounPart.given}» — это ${caseName(gc)}.`
          : `Формы «${nounPart.given}» нет в таблице слова «${lemma}».`;
  }

  let wrongNote: string | null = null;
  if (!attempt.correct) {
    if (attempt.diacriticOnly) wrongNote = 'Почти верно — проверь польские буквы (ą, ę, ó, ł…).';
    else if (ex.mode === 'decline' && adj && ex.column && isAdjAgreementError(adj, attempt.given ?? '', ex.column, ex.case))
      wrongNote = `«${attempt.given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${ex.lexeme.lemma}».`;
    else if (given && given === ex.case && ex.mode === 'pronouns')
      wrongNote =
        ex.context === 'prep'
          ? `«${attempt.given}» — правильный падеж, но после предлога нужна форма с n-.`
          : `«${attempt.given}» — правильный падеж, но эта форма бывает только после предлога.`;
    else if (given) wrongNote = `«${attempt.given}» — это ${caseName(given)}.`;
    else wrongNote = `Формы «${attempt.given}» нет в таблице этого слова.`;
  }

  const rule = ex.mode === 'pronouns' ? rulesById.get(ex.context === 'prep' ? 'pron_after_prep' : 'pron_short_long') : undefined;
  const showRule =
    rule && ex.mode === 'pronouns' && (ex.context === 'prep' || ex.tags.includes('rule:pron_short_long'));

  return (
    <div
      className={`space-y-4 rounded-xl border p-5 ${
        allOk ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
      }`}
    >
      <div className="flex items-baseline justify-between gap-4">
        <div className={`text-lg font-semibold ${allOk ? 'text-emerald-700' : 'text-rose-700'}`}>
          {allOk
            ? '✓ Верно'
            : nounPart && (attempt.correct || nounPart.correct)
              ? '½ Одно слово верно'
              : attempt.diacriticOnly
                ? '≈ Почти'
                : '✗ Неверно'}
        </div>
        {exception && (
          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">Исключение</span>
        )}
      </div>

      {wrongNote && <p className="text-rose-800">{wrongNote}</p>}
      {nounNote && <p className="text-rose-800">{nounNote}</p>}

      <p className="text-sm">
        <span className="text-slate-500">Правильно: </span>
        <b>{ex.accepted.join(' / ')}</b>
        {ex.accepted.length > 1 && <span className="text-slate-500"> (подходит любая)</span>}
        <span className="text-slate-500">
          {' '}
          — {caseName(ex.case)}
          {ex.mode === 'decline' && (ex.column ? `, ${ADJ_COLUMN_LABELS[ex.column].full}` : `, ${NUMBER_LABELS[ex.number]}`)}
        </span>
      </p>
      {ex.mode === 'decline' && adj && (
        <p className="text-sm">
          <span className="text-slate-500">{ex.phrase ? 'Правильно вместе: ' : 'Вместе: '}</span>
          <b>
            {ex.accepted[0]} {lexemeForms(ex.lexeme, ex.number, ex.case)[0]}
          </b>
        </p>
      )}

      {exception && <p className="rounded-lg bg-violet-100 p-3 text-sm text-violet-900">{exception}</p>}

      {showRule && rule && (
        <div className="rounded-lg bg-white/70 p-3 text-sm">
          <div className="font-medium">{rule.title}</div>
          <p className="mt-1 text-slate-600">{rule.explanation}</p>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg bg-white/70 p-2">
        {ex.mode === 'decline' && adj && ex.column ? (
          <div className="space-y-3">
            <AdjectiveTable adjective={adj} active={{ case: ex.case, column: ex.column }} />
            {ex.phrase && <LexemeTable lexeme={ex.lexeme} active={{ case: ex.case, number: ex.number }} />}
          </div>
        ) : ex.mode === 'decline' ? (
          <LexemeTable lexeme={ex.lexeme} active={{ case: ex.case, number: ex.number }} />
        ) : (
          <PronounTable pronoun={ex.pronoun} active={{ case: ex.case, context: ex.context }} />
        )}
      </div>

      {ex.mode === 'decline' && adj ? (
        <a href="/rules?tab=adj" target="_blank" rel="noopener" className="inline-block text-sm text-brand-700 hover:underline">
          📖 Прилагательные в справочнике ↗
        </a>
      ) : ex.mode === 'decline' ? (
        <ReferenceLink c={ex.case} />
      ) : (
        <a href="/rules?tab=pron" target="_blank" rel="noopener" className="inline-block text-sm text-brand-700 hover:underline">
          📖 Все местоимения в справочнике ↗
        </a>
      )}

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        Дальше <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}
