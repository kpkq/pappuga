import type { Attempt } from '../../../core/types';
import { DiffText } from '../../../ui/DiffText';
import { normalize } from '../check';
import { isTypoAccepted } from '../../../core/typo';
import { useZKey } from '../../../ui/TypoAccept';
import { isSelfAccepted, type ChunkExercise } from '../exercises';
import { ERROR_KIND_LABELS } from '../labels';
import type { ChunkErrorKind } from '../types';
import { ChunkDetails } from './ChunkCard';
import { t } from '../../../core/i18n';

/**
 * Обратная связь. Для ввода при ошибке — подсветка различий и кнопка (клавиша Z), которая правит
 * ту же попытку: «Засчитать опечатку», если ввод похож на опечатку, иначе «Я прав — засчитать».
 * Отменить можно до «Дальше».
 */
export function ChunkFeedback({
  ex,
  attempt,
  onNext,
  onSelfAccept,
  onAcceptTypo,
  onUndo,
  known,
  onToggleKnown,
  readOnly = false,
}: {
  ex: ChunkExercise;
  attempt: Attempt;
  onNext: () => void;
  onSelfAccept: () => void;
  /** «Засчитать опечатку» — только когда attempt.typo */
  onAcceptTypo: () => void;
  /** Отмена любого из двух засчитываний */
  onUndo: () => void;
  /** Чанк отмечен «Уже знаю» */
  known: boolean;
  onToggleKnown: () => void;
  /** Просмотр прошлого задания: «Засчитать» и «Отменить» недоступны */
  readOnly?: boolean;
}) {
  const selfAccepted = isSelfAccepted(attempt);
  const typoAccepted = isTypoAccepted(attempt);
  const accepted = selfAccepted || typoAccepted;
  const kind = attempt.givenCategory as ChunkErrorKind | undefined;
  const typo = !attempt.correct && !!attempt.typo;
  const canAccept = !attempt.correct && !readOnly;
  const canUndo = accepted && !readOnly;
  useZKey(canAccept || canUndo, canUndo ? onUndo : typo ? onAcceptTypo : onSelfAccept);

  const near = typo;
  const tone = accepted
    ? 'border-emerald-300 bg-emerald-50'
    : attempt.correct
      ? 'border-emerald-300 bg-emerald-50'
      : near
        ? 'border-beak-300 bg-beak-300/30'
        : 'border-rose-300 bg-rose-50';

  return (
    <div className={`space-y-4 rounded-xl border p-5 ${tone}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-lg font-semibold">
          {typoAccepted ? (
            <span className="text-emerald-800">{t({ ru: '✓ Опечатка засчитана', pl: '✓ Literówka zaliczona' })}</span>
          ) : selfAccepted ? (
            <span className="text-emerald-800">{t({ ru: '✓ Засчитано вручную', pl: '✓ Zaliczone ręcznie' })}</span>
          ) : attempt.correct ? (
            <span className="text-emerald-800">
              {t({ ru: '✓ Верно', pl: '✓ Dobrze' })}
              {attempt.diacriticOnly && (
                <span className="ml-2 text-sm font-normal text-slate-600">
                  — {t({ ru: 'засчитано, но проверь диакритику', pl: 'zaliczone, ale sprawdź znaki diakrytyczne' })}
                </span>
              )}
            </span>
          ) : near ? (
            <span className="text-slate-900">{t({ ru: 'Похоже на опечатку', pl: 'Wygląda na literówkę' })}</span>
          ) : (
            <span className="text-rose-800">{t({ ru: '✗ Неверно', pl: '✗ Źle' })}</span>
          )}
          {kind && !attempt.correct && !near && (
            <span className="ml-2 text-sm font-normal text-slate-600">— {ERROR_KIND_LABELS[kind]}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canAccept && typo && (
            <button
              onClick={onAcceptTypo}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:border-emerald-500 hover:text-emerald-800"
              title={t({
                ru: 'Одна буква не там, где окончание, — засчитать как верный ответ',
                pl: 'Jedna litera poza końcówką — zalicz jako poprawną odpowiedź',
              })}
            >
              {t({ ru: 'Засчитать опечатку', pl: 'Zalicz literówkę' })} <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
            </button>
          )}
          {canAccept && !typo && (
            <button
              onClick={onSelfAccept}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:border-emerald-500 hover:text-emerald-800"
              title={t({
                ru: 'Ответ по сути верный (опечатка или другой правильный вариант) — засчитать',
                pl: 'Odpowiedź w istocie poprawna (literówka albo inny poprawny wariant) — zalicz',
              })}
            >
              {t({ ru: 'Я прав — засчитать', pl: 'Mam rację — zalicz' })} <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
            </button>
          )}
          {canUndo && (
            <button
              onClick={onUndo}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:border-slate-500"
            >
              {t({ ru: 'Отменить', pl: 'Cofnij' })} <kbd className="ml-1 text-xs text-slate-400">Z</kbd>
            </button>
          )}
          <button
            onClick={onNext}
            className="hidden rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700 sm:block"
          >
            {t({ ru: 'Дальше', pl: 'Dalej' })} <span className="ml-1 text-sm opacity-70">Enter</span>
          </button>
        </div>
      </div>

      {/* регистр и пунктуация при проверке не важны — не подсвечиваем их как ошибку */}
      {(!attempt.correct || accepted || attempt.diacriticOnly) && (
        <DiffText given={normalize(attempt.given)} expected={normalize(attempt.expected)} />
      )}
      {selfAccepted && (
        <p className="text-xs text-slate-500">
          {t({
            ru: 'Ответ засчитан как верный, а то, что ты ввёл, сохранено — потом такие варианты можно добавить в допустимые.',
            pl: 'Odpowiedź zaliczona jako poprawna, a to, co wpisałeś, zostało zapisane — później takie warianty można dodać do dopuszczalnych.',
          })}
        </p>
      )}

      <div className="border-t border-slate-200/70 pt-4">
        <ChunkDetails chunk={ex.chunk} />
      </div>

      <div className="text-sm">
        {known ? (
          <span className="text-slate-600">
            ✓ {t({ ru: 'Эта фраза больше не будет попадаться.', pl: 'Ten zwrot nie będzie się już pojawiał.' })}{' '}
            <button onClick={onToggleKnown} className="text-brand-700 hover:underline">
              {t({ ru: 'Вернуть', pl: 'Przywróć' })}
            </button>
          </span>
        ) : (
          <button
            onClick={onToggleKnown}
            className="text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
            title={t({
              ru: 'Фраза больше не будет попадаться в тренировках. Вернуть можно в настройке подхода.',
              pl: 'Zwrot nie będzie się już pojawiał w treningach. Przywrócić go można w ustawieniach serii.',
            })}
          >
            {t({ ru: 'Уже знаю — не показывать', pl: 'Już znam — nie pokazuj' })}
          </button>
        )}
      </div>
    </div>
  );
}
