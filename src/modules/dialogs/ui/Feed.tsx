import { useState } from 'react';
import type { Attempt } from '../../../core/types';
import { isTypoAccepted, trapOf, userRole } from '../play';
import type { Dialog } from '../types';
import { t } from '../../../core/i18n';

/** Почему ответ неверен — `why` ловушки, с которой совпал выбор или ввод. */
export const whyOf = (d: Dialog, a: Attempt) => (a.slot === undefined ? undefined : trapOf(d, a.slot, a.given)?.why);

/**
 * Лента реплик, как в мессенджере (SPEC §13.3): собеседник слева, пользователь справа.
 * count — сколько реплик показано; answers — ответы на пропуски по индексу реплики;
 * activeGap — реплика-пропуск, на которой сейчас отвечают (вместо текста — «…», перевода нет).
 */
export function Feed({
  dialog,
  count,
  answers,
  activeGap,
  showRu,
  openRu,
}: {
  dialog: Dialog;
  count: number;
  answers: Map<number, Attempt>;
  activeGap?: number;
  showRu: boolean;
  /** Реплика, у которой перевод открыт сразу (только что отвеченный пропуск) */
  openRu?: number;
}) {
  const me = userRole(dialog);
  return (
    <div className="space-y-3">
      {dialog.lines.slice(0, count).map((line, i) => {
        const a = answers.get(i);
        return (
          <Bubble
            key={i}
            name={dialog.roles[line.who].name}
            mine={line.who === me}
            text={line.text}
            ru={line.ru}
            answer={a}
            why={a ? whyOf(dialog, a) : undefined}
            waiting={i === activeGap && !a}
            showRu={showRu || i === openRu}
          />
        );
      })}
    </div>
  );
}

function Bubble({
  name,
  mine,
  text,
  ru,
  answer,
  why,
  waiting,
  showRu,
}: {
  name: string;
  mine: boolean;
  text: string;
  ru: string;
  answer?: Attempt;
  why?: string;
  waiting: boolean;
  showRu: boolean;
}) {
  const [ru1, setRu1] = useState(false);
  const ruOpen = showRu || ru1;
  const typo = !!answer && isTypoAccepted(answer);
  // засчитанная опечатка (верная, а в старых попытках — неверная) показывается зачёркнутым вводом
  const wrong = !!answer && (!answer.correct || typo);
  const tone = waiting
    ? 'border-dashed border-slate-300 bg-slate-50'
    : answer
      ? typo
        ? 'border-beak-400 bg-white'
        : answer.correct
          ? 'border-emerald-300 bg-emerald-50'
          : 'border-rose-200 bg-white'
      : mine
        ? 'border-brand-100 bg-brand-50'
        : 'border-slate-200 bg-white';
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <span className="mb-0.5 px-1 text-xs text-slate-500">{name}</span>
      <div className={`max-w-[85%] space-y-1.5 rounded-2xl border px-4 py-2.5 ${tone} ${mine ? 'rounded-br-md' : 'rounded-bl-md'}`}>
        {waiting ? (
          <span className="text-lg tracking-widest text-slate-400">…</span>
        ) : (
          <>
            {wrong && (
              <div className="space-y-0.5">
                <div className={typo ? 'text-slate-600 line-through decoration-beak-500' : 'text-rose-700 line-through decoration-rose-400'}>
                  {answer.given}
                </div>
                {typo && <div className="text-sm text-slate-600">{t({ ru: 'опечатка засчитана', pl: 'literówka zaliczona' })}</div>}
                {!typo && why && <div className="text-sm text-slate-600">{why}</div>}
              </div>
            )}
            <div className="flex items-start gap-2">
              <span className={wrong ? 'font-medium text-emerald-800' : ''}>{text}</span>
              {answer?.correct && !typo && (
                <span className="text-emerald-600" aria-label={t({ ru: 'верно', pl: 'dobrze' })}>
                  ✓
                </span>
              )}
              {!ruOpen && (
                <button
                  onClick={() => setRu1(true)}
                  className="ml-auto shrink-0 rounded px-1 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title={t({ ru: 'Показать перевод', pl: 'Pokaż tłumaczenie' })}
                >
                  RU
                </button>
              )}
            </div>
            {ruOpen && <div className="text-sm text-slate-500">{ru}</div>}
          </>
        )}
      </div>
    </div>
  );
}
