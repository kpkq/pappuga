import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import { firstLetters, gradeTyped, type ClozeExercise, type ProduceExercise } from '../exercises';
import { ExampleText, Gap } from '../ui/ExampleText';

/** Пропуск (впиши в предложение) и Продукция (перевод → польская фраза). */
export function Typed({
  ex,
  attempt,
  onAnswer,
}: {
  ex: ClozeExercise | ProduceExercise;
  attempt: Attempt | null;
  onAnswer: (d: AttemptDraft) => void;
}) {
  const answered = attempt !== null;

  return (
    <div className="space-y-6">
      {ex.mode === 'cloze' ? (
        <div className="space-y-2">
          <p className="text-2xl leading-relaxed" lang="pl">
            <ExampleText
              text={ex.example.text}
              fill={
                !answered ? (
                  <Gap />
                ) : (
                  <b className={attempt.correct ? 'text-emerald-700' : 'text-rose-600'}>{attempt.given}</b>
                )
              }
            />
          </p>
          <p className="text-slate-500">{ex.example.ru}</p>
          {!answered && (
            <p className="text-sm text-slate-500">
              Подсказка: <span className="font-mono" lang="pl">{firstLetters(ex.example.answer)}</span>
            </p>
          )}
        </div>
      ) : (
        <div>
          <p className="text-sm text-slate-500">Напиши по-польски:</p>
          <p className="text-2xl font-semibold">{ex.chunk.ru}</p>
        </div>
      )}
      <TypeAnswer
        disabled={answered}
        state={answered ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        placeholder={ex.mode === 'cloze' ? 'Впиши пропущенное…' : 'Фраза по-польски…'}
        onSubmit={(v) => onAnswer(gradeTyped(ex, v))}
      />
    </div>
  );
}
