import { useCallback, useEffect, useRef, useState } from 'react';
import { usePastView } from '../../../core/session/usePastView';
import { useSession, type AttemptDraft } from '../../../core/session/useSession';
import { useAutoAdvance } from '../../../ui/prefs';
import { attemptOk, flatAttempts, type Attempt } from '../../../core/types';
import { acceptTypo, undoTypo } from '../../../core/typo';
import { BackButton, PastViewBar, PastViewPinned, PinnedButton } from '../../../ui/PastView';
import { isSentenceExercise, type CasesExercise } from '../exercises';
import { ChooseCase } from '../modes/ChooseCase';
import { ChooseForm } from '../modes/ChooseForm';
import { Decline } from '../modes/Decline';
import { FindError } from '../modes/FindError';
import { Pronouns } from '../modes/Pronouns';
import { TypeForm } from '../modes/TypeForm';
import { Feedback } from './Feedback';
import { TypedFeedback } from './TypedFeedback';
import { t } from '../../../core/i18n';

const noop = () => {};

/** Само задание нужного режима. В просмотре прошлых — с готовой попыткой и без приёма ответа. */
function ExerciseView({
  ex,
  attempt,
  onAnswer,
}: {
  ex: CasesExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  switch (ex.mode) {
    case 'choose-form':
      return <ChooseForm ex={ex} attempt={attempt} onAnswer={onAnswer} />;
    case 'choose-case':
      return <ChooseCase ex={ex} attempt={attempt} onAnswer={onAnswer} />;
    case 'find-error':
      return <FindError ex={ex} attempt={attempt} onAnswer={onAnswer} />;
    case 'type-form':
      return <TypeForm ex={ex} attempt={attempt} onAnswer={onAnswer} />;
    case 'decline':
      return <Decline ex={ex} attempt={attempt} onAnswer={onAnswer} />;
    case 'pronouns':
      return <Pronouns ex={ex} attempt={attempt} onAnswer={onAnswer} />;
  }
}

/** «Засчитать опечатку» (как в чанках): кнопка в заголовке карточки, правит ту же попытку. */
export interface TypoProps {
  onAcceptTypo: () => void;
  onUndoTypo: () => void;
  /** Просмотр прошлого задания: без кнопок */
  readOnly?: boolean;
}

function ExerciseFeedback({ ex, attempt, onNext, typo }: { ex: CasesExercise; attempt: Attempt; onNext: () => void; typo: TypoProps }) {
  return isSentenceExercise(ex) ? (
    <Feedback ex={ex} attempt={attempt} onNext={onNext} typo={typo} />
  ) : (
    <TypedFeedback ex={ex} attempt={attempt} onNext={onNext} typo={typo} />
  );
}

export function Session({
  exercises,
  initialAttempts = [],
  phaseSize,
  onProgress,
  onFinish,
  onQuit,
}: {
  exercises: CasesExercise[];
  initialAttempts?: Attempt[];
  /** «Две фазы»: первые phaseSize заданий — фаза 1 (выбор), остальные — фаза 2 (ввод) */
  phaseSize?: number;
  /** После каждого ответа — чтобы сохранить незаконченный подход */
  onProgress?: (attempts: Attempt[]) => void;
  onFinish: (attempts: Attempt[]) => void;
  onQuit: () => void;
}) {
  const s = useSession(exercises, initialAttempts);
  const { next, current, finished, attempts, amend } = s;
  const onAcceptTypo = useCallback(() => amend(acceptTypo), [amend]);
  const onUndoTypo = useCallback(() => amend(undoTypo), [amend]);
  // экран между фазами: показываем, когда дошли до первого задания фазы 2
  const [phase2Started, setPhase2Started] = useState(false);
  const atPhaseBreak = !!phaseSize && s.index === phaseSize && !current && !phase2Started;
  const past = usePastView(attempts.length, s.index);
  const { viewIdx, reviewing } = past;

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  useEffect(() => {
    if (attempts.length > initialAttempts.length) onProgressRef.current?.(attempts);
  }, [attempts, initialAttempts.length]);

  useEffect(() => {
    if (finished) onFinish(attempts);
  }, [finished, attempts, onFinish]);

  useEffect(() => {
    if (!atPhaseBreak || reviewing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        setPhase2Started(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [atPhaseBreak, reviewing]);

  useEffect(() => {
    if (!current || reviewing) return;
    // То же нажатие Enter, которым отправили ответ, может долететь сюда уже после подписки —
    // игнорируем события, созданные раньше, чем появилась обратная связь.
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


  // новый вопрос — к началу страницы (на телефоне после длинной обратной связи ты внизу)
  useEffect(() => {
    if (s.index > 0 || viewIdx !== null) window.scrollTo({ top: 0 });
  }, [s.index, viewIdx]);

  const ex = s.item;
  if (!ex) return null;
  // по словам: у парного задания — два ответа
  const correctSoFar = flatAttempts(attempts).filter((a) => a.correct).length;

  // номер вопроса внутри фазы
  const numIn = (i: number) => (phaseSize ? (i >= phaseSize ? i - phaseSize : i) + 1 : i + 1);
  const inPhase2 = !!phaseSize && s.index >= phaseSize;
  const qNum = numIn(s.index);
  const qTotal = phaseSize ? (inPhase2 ? s.total - phaseSize : phaseSize) : s.total;

  const backButton = <BackButton onClick={past.back} disabled={!past.canBack} />;

  if (viewIdx !== null) {
    const pastEx = exercises[viewIdx];
    const pastAttempt = attempts[viewIdx];
    if (pastEx && pastAttempt) {
      return (
        <div className="space-y-8">
          <PastViewBar
            nav={past}
            label={`${t({ ru: 'Просмотр', pl: 'Podgląd' })}${
              phaseSize ? ` · ${t({ ru: 'фаза', pl: 'faza' })} ${viewIdx >= phaseSize ? 2 : 1}` : ''
            } · ${t({ ru: 'вопрос', pl: 'pytanie' })} ${numIn(viewIdx)}`}
          />

          <ExerciseView key={`past-${viewIdx}`} ex={pastEx} attempt={pastAttempt} onAnswer={noop} />
          <ExerciseFeedback
            ex={pastEx}
            attempt={pastAttempt}
            onNext={past.forward}
            typo={{ onAcceptTypo: noop, onUndoTypo: noop, readOnly: true }}
          />

          <PastViewPinned nav={past} />
        </div>
      );
    }
  }

  if (atPhaseBreak) {
    const p1 = flatAttempts(attempts.slice(0, phaseSize));
    const ok = p1.filter((a) => a.correct).length;
    return (
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <div className="text-sm font-medium text-brand-700">{t({ ru: 'Фаза 1 из 2 пройдена', pl: 'Faza 1 z 2 ukończona' })}</div>
        <div className="text-4xl font-bold tabular-nums">
          {ok} / {p1.length}
        </div>
        <p className="mx-auto max-w-md text-slate-600">
          {t({
            ru: 'Теперь те же предложения в другом порядке — но вариантов уже не будет:',
            pl: 'Teraz te same zdania w innej kolejności — ale bez wariantów do wyboru:',
          })}{' '}
          <b>{t({ ru: 'впиши форму сам', pl: 'wpisz formę sam' })}</b>.
        </p>
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={() => setPhase2Started(true)}
            className="rounded-xl bg-brand-600 px-6 py-3 text-lg font-semibold text-white hover:bg-brand-700"
          >
            {t({ ru: 'Начать фазу 2', pl: 'Zacznij fazę 2' })} <span className="ml-1 text-sm opacity-70">Enter</span>
          </button>
          <span className="text-sm text-slate-500">{backButton}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
          <span>
            {phaseSize && (
              <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">
                {inPhase2 ? t({ ru: 'Фаза 2 · ввод', pl: 'Faza 2 · wpisywanie' }) : t({ ru: 'Фаза 1 · выбор', pl: 'Faza 1 · wybór' })}
              </span>
            )}
            {t({ ru: `Вопрос ${qNum} из ${qTotal}`, pl: `Pytanie ${qNum} z ${qTotal}` })}
          </span>
          <span className="flex items-center gap-3 sm:gap-4">
            {backButton}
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
            style={{ width: `${((s.index + (current ? 1 : 0)) / s.total) * 100}%` }}
          />
        </div>
      </div>

      <ExerciseView key={ex.key} ex={ex} attempt={current} onAnswer={s.answer} />

      {current && <ExerciseFeedback ex={ex} attempt={current} onNext={next} typo={{ onAcceptTypo, onUndoTypo }} />}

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
