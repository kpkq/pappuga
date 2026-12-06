import { useState } from 'react';
import type { AttemptDraft } from '../../../core/session/useSession';
import type { Attempt } from '../../../core/types';
import { TypeAnswer } from '../../../ui/TypeAnswer';
import {
  freeHintLevel,
  gradeTyped,
  hintMask,
  hintSource,
  isHinted,
  maxHintLevel,
  produceTarget,
  type ClozeExercise,
  type ProduceExercise,
} from '../exercises';
import { chunkPrefs } from '../prefs';
import { ExampleText, Gap } from '../ui/ExampleText';
import { t } from '../../../core/i18n';

/** Не уводить фокус из поля ввода при нажатии на лампочку (на телефоне спряталась бы клавиатура). */
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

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
  const [prefs] = useState(() => chunkPrefs.load());
  const free = freeHintLevel(ex, prefs.freeFirstLetters);
  const source = hintSource(ex);
  const max = maxHintLevel(source);
  const [level, setLevel] = useState(free);
  const mask = hintMask(source, level);

  return (
    <div className="space-y-4 sm:space-y-6">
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
        </div>
      ) : (
        <div>
          <p className="text-sm text-slate-500">{t({ ru: 'Напиши по-польски:', pl: 'Napisz po polsku:' })}</p>
          <p className="text-2xl font-semibold">{produceTarget(ex).ru}</p>
        </div>
      )}

      {!answered ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => setLevel((l) => Math.min(l + 1, max))}
            disabled={level >= max}
            className="touch-manipulation rounded-lg border border-beak-400 bg-beak-300/30 px-3 py-1.5 text-slate-800 hover:bg-beak-300/60 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
            title={t({
              ru: 'Открыть ещё по одной букве в каждом слове. Верный ответ с подсказкой не поднимает ступень.',
              pl: 'Odsłoń jeszcze jedną literę w każdym słowie. Poprawna odpowiedź z podpowiedzią nie podnosi poziomu.',
            })}
          >
            💡 {level > free ? t({ ru: 'Ещё букву', pl: 'Jeszcze literę' }) : t({ ru: 'Подсказка', pl: 'Podpowiedź' })}
          </button>
          {mask && (
            <span className="font-mono text-base tracking-wider text-slate-700" lang="pl">
              {mask}
            </span>
          )}
        </div>
      ) : (
        isHinted(attempt) && <p className="text-sm text-slate-500">
            💡 {t({ ru: 'с подсказкой — ступень не поднимается', pl: 'z podpowiedzią — poziom nie rośnie' })}
          </p>
      )}

      <TypeAnswer
        disabled={answered}
        state={answered ? (attempt.correct ? 'correct' : 'wrong') : undefined}
        placeholder={
          ex.mode === 'cloze' ? t({ ru: 'Впиши пропущенное…', pl: 'Wpisz brakujące…' }) : t({ ru: 'Фраза по-польски…', pl: 'Zwrot po polsku…' })
        }
        onSubmit={(v) => onAnswer(gradeTyped(ex, v, level > free, prefs.lenientDiacritics))}
      />
    </div>
  );
}
