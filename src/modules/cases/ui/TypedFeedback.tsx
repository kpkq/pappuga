import { useHref } from 'react-router-dom';
import type { Attempt } from '../../../core/types';
import { rulesById } from '../data';
import type { DeclineExercise, PronounExercise } from '../exercises';
import { isAdjAgreementError } from '../decline';
import { ADJ_COLUMN_LABELS, caseName, NUMBER_LABELS } from '../labels';
import { lexemeForms, type Case } from '../types';
import { AdjectiveTable, LexemeTable, PronounTable } from './ParadigmTable';
import { ReferenceLink } from './ReferenceLink';
import type { TypoProps } from './Session';
import { TYPO_TITLE, TYPO_TONE, TypoButton, TypoDiff, typoState } from '../../../ui/TypoAccept';
import { t } from '../../../core/i18n';

/** Обратная связь для режимов с вводом: «Просклоняй» и «Местоимения». */
export function TypedFeedback({
  ex,
  attempt,
  onNext,
  typo,
}: {
  ex: DeclineExercise | PronounExercise;
  attempt: Attempt;
  onNext: () => void;
  typo: TypoProps;
}) {
  // Ссылки в справочник открываются в новой вкладке — адрес через useHref, с учётом /pappuga/ на GitHub Pages
  const adjHref = useHref('/rules?tab=adj');
  const pronHref = useHref('/rules?tab=pron');
  const ts = typoState(attempt);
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
      ? t({ ru: `Существительное «${lemma}» не вписано.`, pl: `Nie wpisano rzeczownika „${lemma}”.` })
      : nounPart.typo
        ? t({
            ru: `«${nounPart.given}» — одна буква не та, похоже на опечатку.`,
            pl: `„${nounPart.given}” — jedna litera nie ta, wygląda na literówkę.`,
          })
        : nounPart.diacriticOnly
        ? t({
            ru: `«${nounPart.given}» — отличается польской буквой там, где слово меняется: это ошибка формы.`,
            pl: `„${nounPart.given}” — różni się polską literą tam, gdzie słowo się odmienia: to błąd formy.`,
          })
        : gc
          ? t({ ru: `«${nounPart.given}» — это ${caseName(gc)}.`, pl: `„${nounPart.given}” to ${caseName(gc)}.` })
          : t({
              ru: `Формы «${nounPart.given}» нет в таблице слова «${lemma}».`,
              pl: `Formy „${nounPart.given}” nie ma w tabeli słowa „${lemma}”.`,
            });
  }

  let wrongNote: string | null = null;
  if (!attempt.correct) {
    if (attempt.typo)
      wrongNote = t({ ru: 'Одна буква не та — похоже на опечатку.', pl: 'Jedna litera nie ta — wygląda na literówkę.' });
    else if (attempt.diacriticOnly)
      wrongNote = t({
        ru: 'Отличается только польскими буквами, но там, где слово меняется (окончание), — это ошибка формы (ę/e, ą/a…).',
        pl: 'Różni się tylko polskimi literami, ale tam, gdzie słowo się odmienia (końcówka), — to błąd formy (ę/e, ą/a…).',
      });
    else if (ex.mode === 'decline' && adj && ex.column && isAdjAgreementError(adj, attempt.given ?? '', ex.column, ex.case))
      wrongNote = t({
        ru: `«${attempt.given}» — падеж верный, но не тот род или число: прилагательное согласуется с «${ex.lexeme.lemma}».`,
        pl: `„${attempt.given}” — przypadek dobry, ale nie ten rodzaj lub liczba: przymiotnik uzgadnia się z „${ex.lexeme.lemma}”.`,
      });
    else if (given && given === ex.case && ex.mode === 'pronouns')
      wrongNote =
        ex.context === 'prep'
          ? t({
              ru: `«${attempt.given}» — правильный падеж, но после предлога нужна форма с n-.`,
              pl: `„${attempt.given}” — przypadek dobry, ale po przyimku potrzebna jest forma z n-.`,
            })
          : t({
              ru: `«${attempt.given}» — правильный падеж, но эта форма бывает только после предлога.`,
              pl: `„${attempt.given}” — przypadek dobry, ale ta forma występuje tylko po przyimku.`,
            });
    else if (given) wrongNote = t({ ru: `«${attempt.given}» — это ${caseName(given)}.`, pl: `„${attempt.given}” to ${caseName(given)}.` });
    else
      wrongNote = t({
        ru: `Формы «${attempt.given}» нет в таблице этого слова.`,
        pl: `Formy „${attempt.given}” nie ma w tabeli tego słowa.`,
      });
  }

  const rule = ex.mode === 'pronouns' ? rulesById.get(ex.context === 'prep' ? 'pron_after_prep' : 'pron_short_long') : undefined;
  const showRule =
    rule && ex.mode === 'pronouns' && (ex.context === 'prep' || ex.tags.includes('rule:pron_short_long'));

  return (
    <div
      className={`space-y-4 rounded-xl border p-5 ${
        ts && (ts === 'pending' || allOk) ? TYPO_TONE[ts] : allOk ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`text-lg font-semibold ${allOk ? 'text-emerald-700' : ts === 'pending' ? 'text-slate-900' : 'text-rose-700'}`}>
          {allOk
            ? ts === 'accepted'
              ? TYPO_TITLE.accepted()
              : t({ ru: '✓ Верно', pl: '✓ Dobrze' })
            : ts === 'pending'
              ? TYPO_TITLE.pending()
              : nounPart && (attempt.correct || nounPart.correct)
                ? t({ ru: '½ Одно слово верно', pl: '½ Jedno słowo dobrze' })
                : t({ ru: '✗ Неверно', pl: '✗ Źle' })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exception && (
            <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-medium text-white">
              {t({ ru: 'Исключение', pl: 'Wyjątek' })}
            </span>
          )}
          <TypoButton attempt={attempt} onAccept={typo.onAcceptTypo} onUndo={typo.onUndoTypo} readOnly={typo.readOnly} />
        </div>
      </div>

      <TypoDiff attempt={attempt} />
      {wrongNote && !attempt.typo && <p className="text-rose-800">{wrongNote}</p>}
      {nounNote && !nounPart?.typo && <p className="text-rose-800">{nounNote}</p>}

      <p className="text-sm">
        <span className="text-slate-500">{t({ ru: 'Правильно', pl: 'Poprawnie' })}: </span>
        <b>{ex.accepted.join(' / ')}</b>
        {ex.accepted.length > 1 && <span className="text-slate-500"> ({t({ ru: 'подходит любая', pl: 'każda pasuje' })})</span>}
        <span className="text-slate-500">
          {' '}
          — {caseName(ex.case)}
          {ex.mode === 'decline' && (ex.column ? `, ${ADJ_COLUMN_LABELS[ex.column].full}` : `, ${NUMBER_LABELS[ex.number]}`)}
        </span>
      </p>
      {ex.mode === 'decline' && adj && (
        <p className="text-sm">
          <span className="text-slate-500">{ex.phrase ? t({ ru: 'Правильно вместе: ', pl: 'Poprawnie razem: ' }) : t({ ru: 'Вместе: ', pl: 'Razem: ' })}</span>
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
        <a href={adjHref} target="_blank" rel="noopener" className="inline-block text-sm text-brand-700 hover:underline">
          📖 {t({ ru: 'Прилагательные в справочнике', pl: 'Przymiotniki w kompendium' })} ↗
        </a>
      ) : ex.mode === 'decline' ? (
        <ReferenceLink c={ex.case} />
      ) : (
        <a href={pronHref} target="_blank" rel="noopener" className="inline-block text-sm text-brand-700 hover:underline">
          📖 {t({ ru: 'Все местоимения в справочнике', pl: 'Wszystkie zaimki w kompendium' })} ↗
        </a>
      )}

      <button
        onClick={onNext}
        className="hidden rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 sm:block"
      >
        {t({ ru: 'Дальше', pl: 'Dalej' })} <span className="ml-1 text-xs text-slate-400">Enter</span>
      </button>
    </div>
  );
}
