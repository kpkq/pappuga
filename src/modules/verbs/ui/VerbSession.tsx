import { useCallback, useEffect, useRef } from 'react';
import { usePastView } from '../../../core/session/usePastView';
import { useSession } from '../../../core/session/useSession';
import { attemptOk, type Attempt } from '../../../core/types';
import { acceptTypo, undoTypo } from '../../../core/typo';
import { t } from '../../../core/i18n';
import { useAutoAdvance } from '../../../ui/prefs';
import { BackButton, PastViewBar, PastViewPinned, PinnedButton } from '../../../ui/PastView';
import { verbsByLemma } from '../data';
import type { VerbExercise } from '../exercises';
import { MODE_INFO } from '../labels';
import { VerbExerciseView } from './VerbExerciseView';
import { VerbFeedback } from './VerbFeedback';

const noop = () => {};

export function VerbSession({
  exercises,
  initialAttempts = [],
  onProgress,
  onFinish,
  onQuit,
}: {
  exercises: VerbExercise[];
  initialAttempts?: Attempt[];
  onProgress?: (attempts: Attempt[]) => void;
  onFinish: (attempts: Attempt[]) => void;
  onQuit: () => void;
}) {
  const s = useSession(exercises, initialAttempts);
  const { next, current, finished, attempts, amend } = s;
  const past = usePastView(attempts.length, s.index);
  const { viewIdx, reviewing } = past;

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  useEffect(() => {
    if (attempts !== initialAttempts) onProgressRef.current?.(attempts);
  }, [attempts, initialAttempts]);

  useEffect(() => {
    if (finished) onFinish(attempts);
  }, [finished, attempts, onFinish]);

  useEffect(() => {
    if (!current || reviewing) return;
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, next, reviewing]);

  useAutoAdvance(!!current && attemptOk(current) && !reviewing, next);

  useEffect(() => {
    if (s.index > 0 || viewIdx !== null) window.scrollTo({ top: 0 });
  }, [s.index, viewIdx]);

  const acceptT = useCallback(() => amend(acceptTypo), [amend]);
  const undoT = useCallback(() => amend(undoTypo), [amend]);

  if (viewIdx !== null) {
    const pastEx = exercises[viewIdx];
    const pastAttempt = attempts[viewIdx];
    const pastVerb = pastEx && verbsByLemma.get(pastEx.lemma);
    if (pastEx && pastAttempt && pastVerb)
      return (
        <div className="space-y-8">
          <PastViewBar
            nav={past}
            label={`${t({ ru: 'Просмотр · вопрос', pl: 'Podgląd · pytanie' })} ${viewIdx + 1} · ${MODE_INFO[pastEx.mode].title}`}
          />
          <VerbExerciseView key={`past-${viewIdx}`} ex={pastEx} verb={pastVerb} attempt={pastAttempt} onAnswer={noop} />
          <VerbFeedback
            ex={pastEx}
            verb={pastVerb}
            attempt={pastAttempt}
            onNext={past.forward}
            onAcceptTypo={noop}
            onUndoTypo={noop}
            readOnly
          />
          <PastViewPinned nav={past} />
        </div>
      );
  }

  const ex = s.item;
  const verb = ex && verbsByLemma.get(ex.lemma);
  if (!ex || !verb) return null;
  const correctSoFar = attempts.filter(attemptOk).length;

  return (
    <div className="space-y-5 sm:space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{MODE_INFO[ex.mode].title}</span>
            {t({
              ru: `Вопрос ${s.index + 1} из ${s.total}`,
              pl: `Pytanie ${s.index + 1} z ${s.total}`,
            })}
          </span>
          <span className="flex items-center gap-3 sm:gap-4">
            <BackButton onClick={past.back} disabled={!past.canBack} />
            <span>
              {t({ ru: 'Верно', pl: 'Dobrze' })}: {correctSoFar}
            </span>
            <button onClick={onQuit} className="hover:text-slate-900">
              {t({ ru: 'Завершить', pl: 'Zakończ' })}
            </button>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-brand-600 transition-all"
            style={{
              width: `${((s.index + (current ? 1 : 0)) / s.total) * 100}%`,
            }}
          />
        </div>
      </div>

      <VerbExerciseView key={ex.key} ex={ex} verb={verb} attempt={current} onAnswer={s.answer} />
      {current && <VerbFeedback ex={ex} verb={verb} attempt={current} onNext={next} onAcceptTypo={acceptT} onUndoTypo={undoT} />}

      {current && (
        <PinnedButton
          onClick={next}
          className={`text-white ${attemptOk(current) ? 'bg-brand-600 active:bg-brand-700' : 'bg-slate-900 active:bg-slate-700'}`}
        >
          {t({ ru: 'Дальше →', pl: 'Dalej →' })}
        </PinnedButton>
      )}
    </div>
  );
}
