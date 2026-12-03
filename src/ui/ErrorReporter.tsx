import { t, useLang } from '../core/i18n';
import { Component, useEffect, useState, type ReactNode } from 'react';

/**
 * Показывает ошибки прямо на странице — чтобы на телефоне было видно, что сломалось,
 * а не просто «ничего не происходит». Ошибки в обработчиках кнопок React сам не ловит,
 * поэтому слушаем window 'error' и 'unhandledrejection'.
 */
export function ErrorBanner() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const onError = (e: ErrorEvent) => setMsg(e.message || String(e.error));
    const onReject = (e: PromiseRejectionEvent) => setMsg(String(e.reason?.message ?? e.reason));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
    };
  }, []);
  useLang();
  if (!msg) return null;
  return (
    <div className="fixed inset-x-3 bottom-3 z-50 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <b>{t({ ru: 'Что-то сломалось', pl: 'Coś się zepsuło' })}:</b> <span className="break-words font-mono text-xs">{msg}</span>
        </div>
        <button onClick={() => setMsg(null)} className="shrink-0 text-rose-700" aria-label={t({ ru: 'Закрыть', pl: 'Zamknij' })}>
          ✕
        </button>
      </div>
      <button onClick={() => location.reload()} className="mt-2 rounded-md bg-rose-600 px-3 py-1 text-white">
        {t({ ru: 'Обновить страницу', pl: 'Odśwież stronę' })}
      </button>
    </div>
  );
}

/** Ловит ошибки отрисовки, чтобы вместо белого экрана показать сообщение. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-xl space-y-3 p-6">
        <h1 className="text-xl font-bold text-rose-700">{t({ ru: 'Что-то сломалось', pl: 'Coś się zepsuło' })}</h1>
        <p className="break-words font-mono text-sm text-slate-700">{this.state.error.message}</p>
        <button onClick={() => location.reload()} className="rounded-lg bg-brand-600 px-4 py-2 text-white">
          {t({ ru: 'Обновить страницу', pl: 'Odśwież stronę' })}
        </button>
      </div>
    );
  }
}
