import type { ReactNode } from 'react';
import type { Attempt } from '../../../core/types';
import { isTypoAccepted } from '../../../core/typo';
import { t } from '../../../core/i18n';
import { verbsByLemma } from '../data';
import { attemptOk } from '../../../core/types';
import { cellForms, copulaOf, kindOf, type Kind, type VerbExercise } from '../exercises';
import { cellLabel, COPULA_RULE_INFO, KIND_LABELS, MODE_INFO, whoText } from '../labels';
import { whoOf } from './VerbExerciseView';

export function VerbSummary({
  exercises,
  attempts,
  onRepeatMistakes,
  onAgain,
  onSetup,
  notice,
}: {
  exercises: VerbExercise[];
  attempts: Attempt[];
  onRepeatMistakes: (exs: VerbExercise[]) => void;
  onAgain: () => void;
  onSetup: () => void;
  /** Плашка под заголовком: например, «трудные слова на сегодня прорешаны» */
  notice?: ReactNode;
}) {
  const correct = attempts.filter(attemptOk).length;
  const typos = attempts.filter(isTypoAccepted).length;
  const pct = attempts.length ? Math.round((correct / attempts.length) * 100) : 0;
  const mistakes = exercises.map((ex, i) => ({ ex, a: attempts[i] })).filter(({ a }) => a && !attemptOk(a));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Итог подхода', pl: 'Podsumowanie serii' })}</h1>
      {notice}
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t({ ru: 'Точность', pl: 'Trafność' })} value={`${pct}%`} />
        <Stat label={t({ ru: 'Верно', pl: 'Dobrze' })} value={`${correct} / ${attempts.length}`} />
        <Stat label={t({ ru: 'С опечаткой', pl: 'Z literówką' })} value={String(typos)} />
      </div>

      {mistakes.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">{t({ ru: 'Ошибки', pl: 'Błędy' })}</h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {mistakes.map(({ ex, a }) => {
              const verb = verbsByLemma.get(ex.lemma);
              const copula = copulaOf(ex.copula);
              if (copula)
                return (
                  <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                    <span>
                      <span lang="pl">{copula.text.replace('{0}', '___')}</span>:{' '}
                      <b lang="pl">{copula.answer}</b>{' '}
                      <s className="text-sm text-rose-600" lang="pl">
                        {a.given}
                      </s>
                      <span className="text-sm text-slate-500"> · {COPULA_RULE_INFO[copula.rule].title}</span>
                    </span>
                    <span className="text-xs text-slate-400">{MODE_INFO[ex.mode].title}</span>
                  </li>
                );
              return (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                  <span>
                    <span lang="pl">{ex.lemma}</span> → {KIND_LABELS[kindOf(ex.cell) as Kind]}
                    {ex.mode !== 'table' && (
                      <>
                        , <span lang="pl">{whoText(whoOf(ex.cell))}</span>
                      </>
                    )}
                    :{' '}
                    {[a, ...(a.parts ?? [])]
                      .filter((p) => ex.mode !== 'table' || !p.correct)
                      .map((p) => {
                        // у таблицы клетка — из itemId части, у остальных (и предложений) — клетка задания
                        const cell = ex.mode === 'table' ? (p.itemId.split(':').slice(2).join(':') as VerbExercise['cell']) : ex.cell;
                        return (
                          <span key={p.id} className="block">
                            {ex.mode === 'table' && (
                              <span className="text-slate-500" lang="pl">
                                {whoText(whoOf(cell))}:{' '}
                              </span>
                            )}
                            <b lang="pl">
                              {verb ? cellForms(verb, cell).join(' / ') : p.expected}
                            </b>{' '}
                            <s className="text-sm text-rose-600" lang="pl">
                              {p.given}
                            </s>
                            {p.givenCategory && (
                              <span className="text-sm text-slate-500"> · {cellLabel(p.givenCategory, verb?.aspect)}</span>
                            )}
                          </span>
                        );
                      })}
                  </span>
                  <span className="text-xs text-slate-400">{MODE_INFO[ex.mode].title}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="text-emerald-700">{t({ ru: 'Без ошибок', pl: 'Bez błędów' })} 🎉</p>
      )}

      <div className="flex flex-wrap gap-2">
        {mistakes.length > 0 && (
          <button
            onClick={() => onRepeatMistakes(mistakes.map((m) => m.ex))}
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            {t({ ru: 'Повторить ошибки', pl: 'Powtórz błędy' })} ({mistakes.length})
          </button>
        )}
        <button onClick={onAgain} className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-400">
          {t({ ru: 'Ещё подход', pl: 'Jeszcze jedna seria' })}
        </button>
        <button onClick={onSetup} className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-400">
          {t({ ru: 'К настройке', pl: 'Do ustawień' })}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}
