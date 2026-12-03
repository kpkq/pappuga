import { useEffect, useState } from 'react';
import type { Attempt } from '../../../core/types';
import { dialogPrefs } from '../activeSession';
import { isMistake, isTypoAccepted } from '../play';
import type { Dialog } from '../types';
import { Feed, whyOf } from './Feed';
import { t } from '../../../core/i18n';

/** Итог диалога (SPEC §13.3): счёт, весь диалог, ошибки с пояснениями. */
export function DialogSummary({
  dialog,
  attempts,
  hasNext,
  onAgain,
  onNext,
  onThemes,
}: {
  dialog: Dialog;
  attempts: Attempt[];
  hasNext: boolean;
  onAgain: () => void;
  onNext: () => void;
  onThemes: () => void;
}) {
  const [showRu, setShowRu] = useState(() => dialogPrefs.load().showRu);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const correct = attempts.filter((a) => a.correct).length;
  const typos = attempts.filter(isTypoAccepted).length;
  const mistakes = attempts.filter(isMistake);
  const answers = new Map(attempts.map((a) => [a.slot ?? -1, a]));
  const perfect = mistakes.length === 0;

  return (
    <div className="space-y-6">
      <div
        className={`rounded-xl border p-5 ${perfect ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'}`}
      >
        <p className="text-sm text-slate-500">{dialog.title}</p>
        <p className="text-2xl font-bold">
          {t({ ru: `Верно ${correct} из ${attempts.length}`, pl: `Dobrze ${correct} z ${attempts.length}` })}
        </p>
        {typos > 0 && <p className="text-slate-600">{t({ ru: 'С опечаткой (засчитано)', pl: 'Z literówką (zaliczone)' })}: {typos}</p>}
        {perfect && <p className="text-emerald-700">{typos ? t({ ru: 'Без ошибок — только опечатки.', pl: 'Bez błędów — tylko literówki.' }) : t({ ru: 'Без единой ошибки!', pl: 'Bez ani jednego błędu!' })}</p>}
      </div>

      {mistakes.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">{t({ ru: 'Ошибки', pl: 'Błędy' })}</h3>
          <ul className="space-y-2">
            {mistakes.map((a) => (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                <div className="text-rose-700 line-through decoration-rose-400">{a.given}</div>
                <div className="font-medium text-emerald-800">{a.expected}</div>
                {whyOf(dialog, a) && <div className="mt-1 text-slate-600">{whyOf(dialog, a)}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{t({ ru: 'Весь диалог', pl: 'Cały dialog' })}</h3>
          <label className="flex cursor-pointer items-center gap-1.5 text-sm text-slate-500">
            <input type="checkbox" checked={showRu} onChange={() => setShowRu((v) => !v)} className="accent-brand-600" />
            {t({ ru: 'Переводы', pl: 'Tłumaczenia' })}
          </label>
        </div>
        <Feed dialog={dialog} count={dialog.lines.length} answers={answers} showRu={showRu} />
      </section>

      <div className="flex flex-wrap gap-2">
        {hasNext && (
          <button onClick={onNext} className="rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
            {t({ ru: 'Следующий диалог →', pl: 'Następny dialog →' })}
          </button>
        )}
        <button onClick={onAgain} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 hover:border-slate-400">
          {t({ ru: 'Ещё раз', pl: 'Jeszcze raz' })}
        </button>
        <button onClick={onThemes} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 hover:border-slate-400">
          {t({ ru: 'К темам', pl: 'Do tematów' })}
        </button>
      </div>
    </div>
  );
}
