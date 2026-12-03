import type { ReactNode } from 'react';
import { t } from '../core/i18n';

/** Телефон: кнопка закреплена внизу экрана, над панелью браузера и «чёлкой» снизу */
export function PinnedButton({
  onClick,
  className,
  children,
}: {
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="h-20 sm:hidden" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button onClick={onClick} className={`w-full rounded-xl py-3.5 text-lg font-semibold ${className}`}>
          {children}
        </button>
      </div>
    </>
  );
}

/** «← Назад» — посмотреть предыдущее задание подхода */
export function BackButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={t({ ru: 'Посмотреть предыдущее задание (изменить нельзя)', pl: 'Zobacz poprzednie zadanie (bez możliwości zmiany)' })}
      className="rounded-md px-1.5 py-0.5 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      ← {t({ ru: 'Назад', pl: 'Wstecz' })}
    </button>
  );
}

type Nav = { canBack: boolean; atLast: boolean; back: () => void; forward: () => void; toCurrent: () => void };

/** Плашка просмотра прошлого задания: подпись, листание, возврат к текущему. */
export function PastViewBar({ nav, label }: { nav: Nav; label: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-beak-300 bg-beak-300/25 px-3 py-2 text-sm text-slate-600">
      <span className="flex items-center gap-2">
        <BackButton onClick={nav.back} disabled={!nav.canBack} />
        <span>
          {label} · {t({ ru: 'изменить нельзя', pl: 'bez zmian' })}
        </span>
      </span>
      <span className="flex items-center gap-2">
        {!nav.atLast && (
          <button onClick={nav.forward} className="rounded-md px-1.5 py-0.5 hover:bg-white hover:text-slate-900">
            {t({ ru: 'Вперёд →', pl: 'Dalej →' })}
          </button>
        )}
        <button onClick={nav.toCurrent} className="rounded-lg bg-slate-900 px-3 py-1 font-medium text-white hover:bg-slate-700">
          {t({ ru: 'К текущему', pl: 'Do bieżącego' })} <span className="ml-1 hidden text-xs text-slate-400 sm:inline">Esc</span>
        </button>
      </span>
    </div>
  );
}

/** Нижняя кнопка на телефоне в просмотре прошлого */
export function PastViewPinned({ nav }: { nav: Nav }) {
  return (
    <PinnedButton onClick={nav.forward} className="bg-slate-900 text-white active:bg-slate-700">
      {nav.atLast ? t({ ru: 'К текущему', pl: 'Do bieżącego' }) : t({ ru: 'Вперёд →', pl: 'Dalej →' })}
    </PinnedButton>
  );
}
